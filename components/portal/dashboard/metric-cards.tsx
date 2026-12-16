"use client";

import { Banknote, GraduationCap, TrendingDown, TrendingUp, UsersRound, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/lib/i18n/locale-provider";

type Metric = {
  key: string;
  label: string;
  value: string;
  caption: string;
  icon: typeof GraduationCap;
  accent: { chip: string; icon: string; valueClass: string };
  badge: { label: string; tone: "up" | "down" | "flat"; text: string } | null;
};

const ACCENTS = {
  ink: {
    chip: "bg-foreground/[0.04] ring-1 ring-border shadow-sm",
    icon: "text-foreground",
    valueClass: "text-foreground",
  },
} as const;

export function MetricCards({
  loading,
  students,
  staffOnDuty,
  collections,
  cashFlow,
}: {
  loading: boolean;
  students: { value: string; caption: string } | null;
  staffOnDuty: { value: string; caption: string } | null;
  collections: { value: string; caption: string; pct: number | null } | null;
  cashFlow: { value: string; caption: string; pct: number | null; negative: boolean } | null;
}) {
  const { t } = useI18n();
  const metrics: Metric[] = [
    {
      key: "students",
      label: t("dashboard.metricStudentsLabel"),
      value: students?.value ?? "0",
      caption: students?.caption ?? t("dashboard.metricStudentsCaption"),
      icon: GraduationCap,
      accent: ACCENTS.ink,
      badge: { label: t("dashboard.badgeLiveRoster"), tone: "flat", text: t("dashboard.badgeAcrossTiers") },
    },
    {
      key: "staff",
      label: t("dashboard.metricStaffLabel"),
      value: staffOnDuty?.value ?? "0",
      caption: staffOnDuty?.caption ?? t("dashboard.metricStaffCaption"),
      icon: UsersRound,
      accent: ACCENTS.ink,
      badge: { label: t("dashboard.badgeOnDuty"), tone: "flat", text: t("dashboard.badgeToday") },
    },
    {
      key: "collections",
      label: t("dashboard.metricCollectionsLabel"),
      value: collections?.value ?? "0",
      caption: collections?.caption ?? t("dashboard.transactions"),
      icon: Banknote,
      accent: ACCENTS.ink,
      badge: collectionBadge(collections?.pct ?? null, t),
    },
    {
      key: "cashflow",
      label: t("dashboard.metricCashFlowLabel"),
      value: cashFlow?.value ?? "0",
      caption: cashFlow?.caption ?? t("dashboard.metricCashFlowCaption"),
      icon: Wallet,
      accent: ACCENTS.ink,
      badge: flowBadge(cashFlow?.pct ?? null, t),
    },
  ];

  return (
    <div aria-busy={loading} aria-label={t("dashboard.metricsAria")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <article
            key={metric.key}
            className="group relative overflow-hidden rounded-xl border bg-card p-4 transition-shadow hover:shadow-md"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/15 to-transparent"
            />
            <div className="flex items-start justify-between gap-2">
              <span
                aria-hidden
                className={`inline-flex size-10 items-center justify-center rounded-xl ${metric.accent.chip}`}
              >
                <Icon size={20} className={`${metric.accent.icon} transition-transform group-hover:scale-105`} />
              </span>
              {metric.badge ? <ChangeBadge badge={metric.badge} /> : null}
            </div>
            {loading ? (
              <>
                <Skeleton className="mt-4 h-8 w-32" />
                <Skeleton className="mt-3 h-2.5 w-40" />
              </>
            ) : (
              <>
                <p
                  className={`mt-4 text-2xl font-semibold tracking-tight tabular-nums ${
                    metric.key === "cashflow" && cashFlow?.negative ? "text-destructive" : metric.accent.valueClass
                  }`}
                >
                  {metric.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  <span className="font-medium text-foreground/70">{metric.label}</span> ·{" "}
                  <span className="text-muted-foreground">{metric.caption}</span>
                </p>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}

function collectionBadge(pct: number | null, t: (key: never, params?: Record<string, string | number>) => string): Metric["badge"] {
  if (pct === null) return { label: t("dashboard.badgeNoPriorMonth" as never), tone: "flat", text: t("dashboard.badgeVsLastMonth" as never) };
  if (pct >= 0) return { label: t("dashboard.badgePctVsLastMonth" as never, { pct: `+${pct}` }), tone: "up", text: t("dashboard.badgeCollectionsRising" as never) };
  return { label: t("dashboard.badgePctVsLastMonth" as never, { pct }), tone: "down", text: t("dashboard.badgeCollectionsFalling" as never) };
}

function flowBadge(pct: number | null, t: (key: never, params?: Record<string, string | number>) => string): Metric["badge"] {
  if (pct === null) return null;
  if (pct >= 0) return { label: t("dashboard.badgePctVsLastMonth" as never, { pct: `+${pct}` }), tone: "up", text: t("dashboard.badgeCashFlowRising" as never) };
  return { label: t("dashboard.badgePctVsLastMonth" as never, { pct }), tone: "down", text: t("dashboard.badgeCashFlowFalling" as never) };
}

function ChangeBadge({ badge }: { badge: NonNullable<Metric["badge"]> }) {
  const Icon = badge.tone === "up" ? TrendingUp : badge.tone === "down" ? TrendingDown : null;
  return (
    <Badge
      variant={badge.tone === "flat" ? "info" : badge.tone === "down" ? "destructive" : "outline"}
      className="max-w-full truncate"
    >
      {Icon ? <Icon size={12} aria-hidden /> : null}
      <span className="tabular-nums">{badge.label}</span>
      <span className="sr-only">{badge.text}</span>
    </Badge>
  );
}
