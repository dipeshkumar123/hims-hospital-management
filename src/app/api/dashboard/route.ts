import { prisma } from "@/lib/prisma";
import { handle, json, requireUser } from "@/lib/api";
import { round2 } from "@/lib/money";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const appointmentWhere =
      user.role === "DOCTOR"
        ? { scheduledAt: { gte: todayStart, lte: todayEnd }, doctorId: user.doctorId ?? "__none__" }
        : { scheduledAt: { gte: todayStart, lte: todayEnd } };

    const [
      totalPatients,
      todayAppointments,
      bedGroups,
      activeAdmissionsCount,
      activeAdmissions,
      pendingDues,
      todayCollections,
      wards,
      recentPatients,
    ] = await Promise.all([
      prisma.patient.count(),
      prisma.appointment.findMany({
        where: appointmentWhere,
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          doctor: { select: { id: true, name: true, department: true } },
        },
        orderBy: { scheduledAt: "asc" },
      }),
      prisma.bed.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.admission.count({ where: { status: "ADMITTED" } }),
      prisma.admission.findMany({
        where: { status: "ADMITTED" },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          doctor: { select: { name: true } },
          bed: { include: { ward: { select: { name: true } } } },
        },
        orderBy: { admittedAt: "desc" },
        take: 6,
      }),
      prisma.bill.aggregate({
        where: { balance: { gt: 0 } },
        _sum: { balance: true },
        _count: { _all: true },
      }),
      prisma.payment.aggregate({
        where: { paidAt: { gte: todayStart, lte: todayEnd } },
        _sum: { amount: true },
      }),
      prisma.ward.findMany({
        orderBy: { name: "asc" },
        include: { beds: { select: { status: true } } },
      }),
      prisma.patient.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, uhid: true, fullName: true, gender: true, createdAt: true },
      }),
    ]);

    const bedCounts: Record<string, number> = {
      AVAILABLE: 0,
      OCCUPIED: 0,
      CLEANING: 0,
      MAINTENANCE: 0,
    };
    for (const group of bedGroups) {
      bedCounts[group.status] = group._count._all;
    }
    const totalBeds = Object.values(bedCounts).reduce((a, b) => a + b, 0);

    return json({
      cards: {
        totalPatients,
        todayAppointments: todayAppointments.length,
        activeAdmissions: activeAdmissionsCount,
        occupiedBeds: bedCounts.OCCUPIED,
        availableBeds: bedCounts.AVAILABLE,
        totalBeds,
        pendingDues: round2(pendingDues._sum.balance ?? 0),
        pendingBills: pendingDues._count._all,
        todayCollections: round2(todayCollections._sum.amount ?? 0),
      },
      bedCounts,
      todayAppointments,
      activeAdmissions,
      wards: wards.map((ward) => ({
        id: ward.id,
        name: ward.name,
        type: ward.type,
        total: ward.beds.length,
        occupied: ward.beds.filter((bed) => bed.status === "OCCUPIED").length,
        available: ward.beds.filter((bed) => bed.status === "AVAILABLE").length,
      })),
      recentPatients,
    });
  });
}
