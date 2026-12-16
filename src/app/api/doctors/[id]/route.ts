import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { doctorSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser();
    const { id } = await ctx.params;
    const doctor = await prisma.doctor.findUnique({
      where: { id },
      include: { user: { select: { email: true } } },
    });
    if (!doctor) throw new ApiError(404, "Doctor not found.");
    return json({ doctor });
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser(["ADMIN"]);
    const { id } = await ctx.params;
    const body = doctorSchema.partial().parse(await readJson(req));

    const existing = await prisma.doctor.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Doctor not found.");

    const doctor = await prisma.doctor.update({
      where: { id },
      data: {
        ...body,
        email: body.email === undefined ? undefined : body.email || null,
      },
      include: { user: { select: { email: true } } },
    });

    return json({ doctor });
  });
}
