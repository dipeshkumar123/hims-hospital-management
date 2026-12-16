"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ElementType, type ReactNode } from "react";
import {
  BarChart3,
  BedDouble,
  CalendarDays,
  ChevronRight,
  ClipboardPlus,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptIndianRupee,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { SessionProvider, useSession } from "./Session";
import { ToastProvider, useToast } from "./Toast";
import { Badge, Button, cn } from "./ui";
import { api, errorMessage } from "@/lib/client";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { initials } from "@/lib/format";
import type { SessionUser } from "@/lib/auth";

type NavItem = { href: string; label: string; icon: ElementType; roles: Role[] };

const ALL_ROLES: Role[] = ["ADMIN", "RECEPTION", "DOCTOR", "NURSE", "BILLING", "LAB"];

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL_ROLES },
  { href: "/patients", label: "Patients", icon: Users, roles: ALL_ROLES },
  {
    href: "/appointments",
    label: "Appointments",
    icon: CalendarDays,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "NURSE", "LAB"],
  },
  {
    href: "/doctors",
    label: "Doctors",
    icon: Stethoscope,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "NURSE"],
  },
  {
    href: "/admissions",
    label: "Admissions (IPD)",
    icon: ClipboardPlus,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "NURSE", "BILLING"],
  },
  { href: "/beds", label: "Beds & Wards", icon: BedDouble, roles: ["ADMIN", "RECEPTION", "NURSE"] },
  {
    href: "/billing",
    label: "Billing",
    icon: ReceiptIndianRupee,
    roles: ["ADMIN", "RECEPTION", "BILLING", "LAB"],
  },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ALL_ROLES },
  { href: "/audit", label: "Audit Log", icon: ShieldCheck, roles: ["ADMIN"] },
];

function SidebarContent({
  user,
  pathname,
  onNavigate,
}: {
  user: SessionUser;
  pathname: string;
  onNavigate?: () => void;
}) {
  const items = NAV.filter((item) => item.roles.includes(user.role));

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm">
          <HeartPulse className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold tracking-tight text-slate-900">Aarogya HIMS</p>
          <p className="text-[11px] font-medium text-slate-500">Hospital Management</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-teal-50 text-teal-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className={cn("h-4 w-4", active ? "text-teal-600" : "text-slate-400")} />
              {item.label}
              {active && <ChevronRight className="ml-auto h-3.5 w-3.5 text-teal-500" />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-500">Signed in as</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">{user.name}</p>
          <p className="truncate text-xs text-slate-500">
            {ROLE_LABELS[user.role]} · {user.email}
          </p>
        </div>
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const user = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const current =
    NAV.filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)).sort(
      (a, b) => b.href.length - a.href.length
    )[0] ?? null;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <SidebarContent user={user} pathname={pathname} />
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">
            <SidebarContent
              user={user}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-base font-semibold text-slate-800">
            {current?.label ?? "Aarogya HIMS"}
          </h1>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Badge tone="teal">{ROLE_LABELS[user.role]}</Badge>
            <div className="hidden items-center gap-2 sm:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-xs font-semibold text-white">
                {initials(user.name)}
              </div>
              <span className="max-w-[140px] truncate text-sm font-medium text-slate-700">
                {user.name}
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={handleLogout} loading={loggingOut}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  return (
    <SessionProvider user={user}>
      <ToastProvider>
        <Shell>{children}</Shell>
      </ToastProvider>
    </SessionProvider>
  );
}
