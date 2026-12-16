import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handle, json, readJson, requireUser } from "@/lib/api";
import { patientSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

export async function GET(req: Request) {
  return handle(async () => {
    await requireUser();
    const q = new URL(req.url).searchParams.get("q")?.trim();

    const where: Prisma.PatientWhereInput = q
      ? {
          OR: [
            { uhid: { contains: q } },
            { fullName: { contains: q } },
            { phone: { contains: q } },
          ],
        }
      : {};

    const patients = await prisma.patient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return json({ patients });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "RECEPTION"]);
    const body = patientSchema.parse(await readJson(req));
    const year = new Date().getFullYear();

    const patient = await prisma.$transaction(async (tx) => {
      const counter = await tx.counter.upsert({
        where: { key: `uhid-${year}` },
        create: { key: `uhid-${year}`, value: 1 },
        update: { value: { increment: 1 } },
      });
      const uhid = `UHID-${year}-${String(counter.value).padStart(4, "0")}`;

      const created = await tx.patient.create({
        data: {
          ...body,
          uhid,
          dateOfBirth: new Date(body.dateOfBirth),
          email: body.email || null,
          bloodGroup: body.bloodGroup || null,
          allergies: body.allergies || null,
        },
      });

      await logAudit(tx, user.id, "PATIENT_REGISTERED", "Patient", created.id, { uhid });
      return created;
    });

    return json({ patient }, 201);
  });
}
