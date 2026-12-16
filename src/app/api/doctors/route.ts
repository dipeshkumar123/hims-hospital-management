import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handle, json, readJson, requireUser } from "@/lib/api";
import { doctorSchema } from "@/lib/validation";

export async function GET(req: Request) {
  return handle(async () => {
    await requireUser();
    const q = new URL(req.url).searchParams.get("q")?.trim();

    const where: Prisma.DoctorWhereInput = q
      ? {
          OR: [
            { name: { contains: q } },
            { department: { contains: q } },
            { speciality: { contains: q } },
          ],
        }
      : {};

    const doctors = await prisma.doctor.findMany({
      where,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: { user: { select: { email: true } } },
    });

    return json({ doctors });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireUser(["ADMIN"]);
    const body = doctorSchema.parse(await readJson(req));

    const doctor = await prisma.doctor.create({
      data: {
        ...body,
        email: body.email || null,
        active: body.active ?? true,
      },
      include: { user: { select: { email: true } } },
    });

    return json({ doctor }, 201);
  });
}
