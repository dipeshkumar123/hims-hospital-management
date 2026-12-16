import { prisma } from "@/lib/prisma";
import { handle, json, requireUser } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    await requireUser(["ADMIN"]);

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 150,
      include: { user: { select: { name: true, role: true } } },
    });

    return json({ logs });
  });
}
