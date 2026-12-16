"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRightLeft,
  CalendarDays,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Receipt,
  School,
  UserCog,
  Users,
  Wallet,
  Globe,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Can, SessionRole, SessionRolesProvider, useSessionRoles } from "@/components/auth/session-roles";
import { useI18n } from "@/lib/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type NavItem = { href: string; label: string; icon: typeof LayoutDashboard };

export type NavSection = {
  title: string;
  roles: SessionRole[];
  items: NavItem[];
};

export const NAV_SECTIONS_DATA: { titleKey: string; roles: SessionRole[]; items: { href: string; labelKey: string; icon: typeof LayoutDashboard }[] }[] = [
  { titleKey: "nav.dashboard", roles: ["ADMIN", "ACADEMIC_ADMIN", "ACCOUNTANT", "EXAMINATION_OFFICER", "SYSTEM_ADMIN"], items: [{ href: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard }] },
  { titleKey: "nav.academicAffairs", roles: ["ADMIN", "ACADEMIC_ADMIN", "EXAMINATION_OFFICER", "RECEPTIONIST"], items: [
    { href: "/academic/students", labelKey: "nav.students", icon: Users },
    { href: "/academic/teachers", labelKey: "nav.teachers", icon: GraduationCap },
    { href: "/academic/attendance", labelKey: "nav.attendance", icon: CalendarDays },
    { href: "/school/admin/exams", labelKey: "nav.examinationCenter", icon: ClipboardList },
    { href: "/academic/timetable", labelKey: "nav.timetable", icon: CalendarDays },
  ]},
  { titleKey: "nav.financialAffairs", roles: ["ADMIN", "ACCOUNTANT", "FINANCE_ADMIN", "CASHIER", "FINANCE_APPROVER", "AUDITOR"], items: [
    { href: "/school/admin/finance/dashboard", labelKey: "nav.financialDashboard", icon: LayoutDashboard },
    { href: "/school/admin/finance/payments", labelKey: "nav.studentsPayments", icon: Receipt },
    { href: "/school/admin/finance/payouts", labelKey: "nav.teacherPayouts", icon: Wallet },
    { href: "/school/admin/finance/expenses", labelKey: "nav.expenses", icon: ArrowRightLeft },
  ]},
  { titleKey: "nav.peopleOperations", roles: ["ADMIN", "ACADEMIC_ADMIN"], items: [
    { href: "/school/admin/staff/attendance", labelKey: "nav.staffAttendance", icon: CalendarDays },
    { href: "/people/departments", labelKey: "nav.departments", icon: School },
    { href: "/people/notifications", labelKey: "nav.notifications", icon: Megaphone },
    { href: "/people/communication", labelKey: "nav.communication", icon: FileText },
  ]},
  { titleKey: "nav.mySchool", roles: ["ADMIN", "SYSTEM_ADMIN"], items: [
    { href: "/admin/profile", labelKey: "nav.profileSubscription", icon: UserCog },
  ]},
  { titleKey: "nav.adminSystem", roles: ["ADMIN", "SYSTEM_ADMIN"], items: [
    { href: "/system/users", labelKey: "nav.usersAccess", icon: UserCog },
    { href: "/system/staff", labelKey: "nav.staff", icon: Users },
  ]},
];

const navSectionTitles: Record<string, string> = {
  "nav.dashboard": "Overview",
  "nav.academicAffairs": "Academic Affairs",
  "nav.financialAffairs": "Financial Affairs",
  "nav.peopleOperations": "People & Operations",
  "nav.mySchool": "My School",
  "nav.adminSystem": "Administration & System",
};

// Legacy alias for mobile-top-bar.tsx
export const NAV_SECTIONS = NAV_SECTIONS_DATA;

function sectionVisible(section: { roles: SessionRole[] }, roles: string[] | null): boolean {
  if (!roles) return false;
  return section.roles.some((role) => roles.includes(role));
}

export function Sidebar() {
  const pathname = usePathname();
  const roles = useSessionRoles();
  const { t } = useI18n();

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e bg-background p-4 md:flex print:hidden">
      <p className="px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {t("shell.adminPortal")}
      </p>
      <nav aria-label={t("shell.adminPortal")} className="mt-4 flex flex-1 flex-col gap-4 overflow-y-auto">
        {NAV_SECTIONS_DATA.filter((section) => sectionVisible(section, roles)).map((section) => (
          <div key={section.titleKey}>
            <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {t(section.titleKey as keyof typeof t)}
            </p>
            <div className="mt-1 flex flex-col gap-1">
              {section.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const className = cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                );
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={className}>
                    <Icon size={18} aria-hidden />
                    {t(item.labelKey as keyof typeof t)}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <LocaleSwitcher />
      <LogoutButton />
    </aside>
  );
}

function LocaleSwitcher() {
  const { locale, setLocale } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        type="button"
      >
        <Globe size={18} aria-hidden />
        {locale === "en" ? "English" : "العربية"}
        <ChevronDown size={14} className="ms-auto opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[140px]">
        <DropdownMenuItem
          className={"cursor-pointer focus:bg-accent focus:text-accent-foreground" + (locale === "en" ? " bg-accent text-accent-foreground" : "")}
          onClick={() => setLocale("en")}
        >
          English
        </DropdownMenuItem>
        <DropdownMenuItem
          className={"cursor-pointer focus:bg-accent focus:text-accent-foreground" + (locale === "ar" ? " bg-accent text-accent-foreground" : "")}
          onClick={() => setLocale("ar")}
        >
          العربية
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const [roles, setRoles] = React.useState<SessionRole[] | null>(null);

  React.useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem("ad_roles");
      setRoles(raw ? (JSON.parse(raw) as SessionRole[]) : []);
    } catch {
      setRoles([]);
    }
  }, []);

  return (
    <SessionRolesProvider roles={roles}>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </SessionRolesProvider>
  );
}

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const { t } = useI18n();

  async function logout() {
    try {
      await fetch("/api/session/logout", { method: "POST" });
    } catch {
      // Cookies may already be gone; still land on login.
    } finally {
      try {
        window.sessionStorage.removeItem("ad_roles");
      } catch {
        // Storage unavailable — nothing to clear.
      }
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={() => void logout()}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      <LogOut size={18} aria-hidden />
      {t("nav.signOut")}
    </button>
  );
}

export { Can };