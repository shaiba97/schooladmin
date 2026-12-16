"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardList, Receipt, Wallet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useI18n } from "@/lib/i18n/locale-provider";

const SHORTCUTS = [
  {
    href: "/school/admin/exams",
    labelKey: "nav.examinationCenter",
    captionKey: "dashboard.shortcutExamsCaption",
    icon: ClipboardList,
    accent: "bg-foreground/[0.04] ring-1 ring-border text-foreground",
  },
  {
    href: "/school/admin/finance/payments",
    labelKey: "dashboard.shortcutPaymentsLabel",
    captionKey: "dashboard.shortcutPaymentsCaption",
    icon: Receipt,
    accent: "bg-foreground/[0.04] ring-1 ring-border text-foreground",
  },
  {
    href: "/school/admin/finance/payouts",
    labelKey: "nav.teacherPayouts",
    captionKey: "dashboard.shortcutPayoutsCaption",
    icon: Wallet,
    accent: "bg-foreground/[0.04] ring-1 ring-border text-foreground",
  },
  {
    href: "/school/admin/staff/attendance",
    labelKey: "nav.staffAttendance",
    captionKey: "dashboard.shortcutAttendanceCaption",
    icon: CalendarDays,
    accent: "bg-foreground/[0.04] ring-1 ring-border text-foreground",
  },
];

export function ShortcutCards() {
  const { t } = useI18n();
  return (
    <Card className="gap-0">
      <CardHeader className="border-b">
        <CardTitle>{t("dashboard.shortcutsTitle")}</CardTitle>
        <CardDescription>{t("dashboard.shortcutsDesc")}</CardDescription>
      </CardHeader>
      <CardContent className="p-3">
        {SHORTCUTS.length === 0 ? (
          <EmptyState title={t("dashboard.shortcutsEmpty")} />
        ) : (
          <nav aria-label={t("dashboard.shortcutsAria")} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {SHORTCUTS.map((shortcut) => {
              const Icon = shortcut.icon;
              return (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition-all hover:border-foreground/20 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span
                    aria-hidden
                    className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ring-1 ${shortcut.accent}`}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{t(shortcut.labelKey as never)}</span>
                    <span className="block truncate text-xs text-muted-foreground">{t(shortcut.captionKey as never)}</span>
                  </span>
                  <ArrowRight
                    size={16}
                    aria-hidden
                    className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 group-hover:text-foreground"
                  />
                </Link>
              );
            })}
          </nav>
        )}
      </CardContent>
    </Card>
  );
}
