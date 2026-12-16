import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, requireUser } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser();
    const { id } = await ctx.params;

    const admission = await prisma.admission.findUnique({
      where: { id },
      include: {
        patient: {
          select: {
            id: true,
            uhid: true,
            fullName: true,
            phone: true,
            gender: true,
            dateOfBirth: true,
            bloodGroup: true,
            allergies: true,
          },
        },
        doctor: { select: { id: true, name: true, department: true, speciality: true } },
        bed: { include: { ward: { select: { id: true, name: true, type: true } } } },
        createdBy: { select: { name: true } },
        discharge: {
          include: {
            createdBy: { select: { name: true } },
            overrideBy: { select: { name: true } },
          },
        },
        bills: {
          include: {
            items: { orderBy: { createdAt: "asc" } },
            payments: {
              orderBy: { paidAt: "desc" },
              include: { receivedBy: { select: { name: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!admission) throw new ApiError(404, "Admission not found.");
    return json({ admission });
  });
}
