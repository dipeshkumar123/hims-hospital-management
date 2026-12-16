import { prisma } from "@/lib/prisma";
import { handle, json, readJson, requireUser } from "@/lib/api";
import { wardSchema } from "@/lib/validation";

export async function GET() {
  return handle(async () => {
    await requireUser();

    const wards = await prisma.ward.findMany({
      orderBy: { name: "asc" },
      include: {
        beds: {
          orderBy: { bedNumber: "asc" },
          include: {
            admissions: {
              where: { status: "ADMITTED" },
              select: {
                id: true,
                patient: { select: { id: true, fullName: true, uhid: true } },
              },
            },
          },
        },
      },
    });

    return json({ wards });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireUser(["ADMIN"]);
    const body = wardSchema.parse(await readJson(req));

    const ward = await prisma.ward.create({
      data: { name: body.name, type: body.type, floor: body.floor || null },
    });

    return json({ ward }, 201);
  });
}
