import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { ApiError, handle, json, readJson } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import type { Role } from "@/lib/constants";

export async function POST(req: Request) {
  return handle(async () => {
    const body = loginSchema.parse(await readJson(req));

    const user = await prisma.user.findUnique({
      where: { email: body.email },
      include: { doctor: { select: { id: true } } },
    });

    // Same message for unknown email, inactive user and wrong password.
    if (!user || !user.active) {
      throw new ApiError(401, "Invalid email or password.");
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new ApiError(401, "Invalid email or password.");
    }

    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as Role,
      doctorId: user.doctor?.id ?? null,
    };

    await createSession(sessionUser);
    return json({ user: sessionUser });
  });
}
