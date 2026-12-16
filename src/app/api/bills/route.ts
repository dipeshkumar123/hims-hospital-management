import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, dayRange, handle, json, readJson, requireUser } from "@/lib/api";
import { billCreateSchema } from "@/lib/validation";
import { PAYMENT_STATUSES } from "@/lib/constants";
import { recalcBill } from "@/lib/billing";
import { logAudit } from "@/lib/audit";
import { round2 } from "@/lib/money";

export async function GET(req: Request) {
  return handle(async () => {
    await requireUser();
    const sp = new URL(req.url).searchParams;
    const where: Prisma.BillWhereInput = {};

    const status = sp.get("status");
    if (status && (PAYMENT_STATUSES as readonly string[]).includes(status)) {
      where.status = status;
    }
    const patientId = sp.get("patientId");
    if (patientId) where.patientId = patientId;
    const admissionId = sp.get("admissionId");
    if (admissionId) where.admissionId = admissionId;

    const from = sp.get("from");
    const to = sp.get("to");
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: dayRange(from).start } : {}),
        ...(to ? { lte: dayRange(to).end } : {}),
      };
    }

    const q = sp.get("q")?.trim();
    if (q) {
      where.OR = [
        { billNumber: { contains: q } },
        { patient: { fullName: { contains: q } } },
        { patient: { uhid: { contains: q } } },
      ];
    }

    const bills = await prisma.bill.findMany({
      where,
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        admission: {
          select: {
            id: true,
            status: true,
            bed: { select: { bedNumber: true, ward: { select: { name: true } } } },
          },
        },
        createdBy: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    return json({ bills });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "BILLING"]);
    const body = billCreateSchema.parse(await readJson(req));
    const year = new Date().getFullYear();

    const bill = await prisma.$transaction(async (tx) => {
      const patient = await tx.patient.findUnique({ where: { id: body.patientId } });
      if (!patient) throw new ApiError(404, "Selected patient was not found.");

      let admission: {
        id: string;
        patientId: string;
        admittedAt: Date;
        bed: { bedNumber: string; dailyRate: number; ward: { name: string } };
      } | null = null;

      if (body.admissionId) {
        admission = await tx.admission.findUnique({
          where: { id: body.admissionId },
          include: { bed: { include: { ward: { select: { name: true } } } } },
        });
        if (!admission) throw new ApiError(404, "Selected admission was not found.");
        if (admission.patientId !== body.patientId) {
          throw new ApiError(422, "The selected admission does not belong to this patient.");
        }
        const existingBill = await tx.bill.findFirst({ where: { admissionId: admission.id } });
        if (existingBill) {
          throw new ApiError(
            409,
            `A bill (${existingBill.billNumber}) already exists for this admission.`
          );
        }
      }

      const counter = await tx.counter.upsert({
        where: { key: `bill-${year}` },
        create: { key: `bill-${year}`, value: 1 },
        update: { value: { increment: 1 } },
      });
      const billNumber = `BILL-${year}-${String(counter.value).padStart(4, "0")}`;

      const created = await tx.bill.create({
        data: {
          billNumber,
          patientId: body.patientId,
          admissionId: admission?.id ?? null,
          discountPercent: body.discountPercent,
          taxPercent: body.taxPercent,
          notes: body.notes || null,
          createdById: user.id,
        },
      });

      // For IPD bills, pre-fill the room/bed charge for the days stayed so far.
      if (admission) {
        const days = Math.max(
          1,
          Math.ceil((Date.now() - admission.admittedAt.getTime()) / (24 * 60 * 60 * 1000))
        );
        const rate = admission.bed.dailyRate;
        await tx.billItem.create({
          data: {
            billId: created.id,
            category: "ROOM",
            description: `Room charges — ${admission.bed.ward.name} / Bed ${admission.bed.bedNumber} (${days} day${days > 1 ? "s" : ""})`,
            quantity: days,
            unitPrice: rate,
            amount: round2(days * rate),
          },
        });
      }

      await recalcBill(tx, created.id);
      await logAudit(tx, user.id, "BILL_CREATED", "Bill", created.id, {
        billNumber,
        uhid: patient.uhid,
        admissionId: admission?.id ?? null,
      });

      return tx.bill.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          admission: {
            select: {
              id: true,
              status: true,
              bed: { select: { bedNumber: true, ward: { select: { name: true } } } },
            },
          },
          items: { orderBy: { createdAt: "asc" } },
          payments: true,
        },
      });
    });

    return json({ bill }, 201);
  });
}
