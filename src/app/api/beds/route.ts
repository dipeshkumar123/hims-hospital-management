import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { bedSchema } from "@/lib/validation";
import { BED_STATUSES } from "@/lib/constants";

export async function GET(req: Request) {
  return handle(async () => {
    await requireUser();
    const sp = new URL(req.url).searchParams;
    const where: Prisma.BedWhereInput = {};

    const status = sp.get("status");
    if (status && (BED_STATUSES as readonly string[]).includes(status)) {
      where.status = status;
    }
    const wardId = sp.get("wardId");
    if (wardId) where.wardId = wardId;

    const beds = await prisma.bed.findMany({
      where,
      include: { ward: { select: { id: true, name: true, type: true } } },
      orderBy: [{ ward: { name: "asc" } }, { bedNumber: "asc" }],
    });

    return json({ beds });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireUser(["ADMIN"]);
    const body = bedSchema.parse(await readJson(req));

    const ward = await prisma.ward.findUnique({ where: { id: body.wardId } });
    if (!ward) throw new ApiError(404, "Selected ward was not found.");

    const bed = await prisma.bed.create({
      data: {
        wardId: body.wardId,
        bedNumber: body.bedNumber,
        roomNumber: body.roomNumber || null,
        type: body.type,
        dailyRate: body.dailyRate,
      },
      include: { ward: { select: { id: true, name: true, type: true } } },
    });

    return json({ bed }, 201);
  });
}
