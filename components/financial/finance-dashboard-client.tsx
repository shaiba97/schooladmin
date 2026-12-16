"use client";

import * as React from "react";
import Link from "next/link";
import {
  CircleCheck,
  CirclePlus,
  Loader2,
  RefreshCw,
  ReceiptText,
  School,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getFinanceDashboard,
  listFinanceExpenses,
  listFinancePayments,
  type ApiFinanceExpense,
  type ApiFinancePayment,
  type FinanceDashboardActivity,
  type FinanceDashboardStats,
} from "@/lib/api/finance";
import { listFinancePayouts, type ApiPayout } from "@/lib/api/payroll";
import { academicErrorMessage } from "@/lib/format";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

const MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function buildCashFlowConfig(t: (key: MessageKey) => string): ChartConfig {
  return {
    revenue: { label: t("dash.cashFlowRevenue"), color: "#10b981" },
    expenses: { label: t("dash.cashFlowExpenses"), color: "#f59e0b" },
    payroll: { label: t("dash.cashFlowPayroll"), color: "#0d9488" },
  };
}

function buildCollectionConfig(t: (key: MessageKey) => string): ChartConfig {
  return {
    amount: { label: t("dash.collected"), color: "#14b8a6" },
  };
}

const DONUT_PALETTE = [
  "#0f766e",
  "#14b8a6",
  "#10b981",
  "#059669",
  "#34d399",
  "#2dd4bf",
  "#99f6e4",
  "#0d9488",
  "#a7f3d0",
  "#f59e0b",
];

const QUICK_ACTIONS: { href: string; labelKey: MessageKey; icon: typeof CirclePlus }[] = [
  {
    href: "/school/admin/finance/payments",
    labelKey: "dash.quickRecordPayment",
    icon: CirclePlus,
  },
  {
    href: "/school/admin/finance/expenses",
    labelKey: "dash.quickApproveExpenses",
    icon: ReceiptText,
  },
  {
    href: "/school/admin/finance/payouts",
    labelKey: "dash.quickViewPayouts",
    icon: Wallet,
  },
];

const ACTIVITY_TYPE_META: Record<string, { labelKey: MessageKey; variant: BadgeVariant }> = {
  collection: { labelKey: "dash.activityPayment", variant: "success" },
  expense: { labelKey: "dash.activityExpense", variant: "warning" },
  payroll: { labelKey: "dash.activityPayroll", variant: "info" },
};

function formatMoney(value: number, currency: string) {
  const amount = Number.isFinite(value) ? value : 0;
  let code = (currency || "SDG").toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) code = "SDG";

  let formatter = currencyFormatters.get(code);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: code,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    } catch {
      formatter = new Intl.NumberFormat("en-GB", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    currencyFormatters.set(code, formatter);
  }

  return formatter.format(amount);
}

function formatCompactMoney(value: number, currency: string) {
  const amount = Number.isFinite(value) ? value : 0;
  let code = (currency || "SDG").toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) code = "SDG";

  let formatter = currencyFormatters.get(`compact:${code}`);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: code,
        currencyDisplay: "narrowSymbol",
        notation: "compact",
        maximumFractionDigits: 1,
      } as Intl.NumberFormatOptions);
    } catch {
      formatter = new Intl.NumberFormat("en-GB", {
        notation: "compact",
        maximumFractionDigits: 1,
      });
    }
    currencyFormatters.set(`compact:${code}`, formatter);
  }

  return formatter.format(amount);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return DATE_TIME_FORMATTER.format(date);
}

function monthKeyOf(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function lastMonthBuckets(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1) + index, 1),
    );
    return {
      key: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`,
      label: MONTH_YEAR_FORMATTER.format(date),
    };
  });
}

function isCompletedPayment(payment: ApiFinancePayment) {
  return String(payment.statusLabel ?? payment.paymentStatus ?? "").toLowerCase() === "completed";
}

function pickPrimaryCurrency(
  payments: ApiFinancePayment[],
  expenses: ApiFinanceExpense[],
  payouts: ApiPayout[],
) {
  const counts = new Map<string, number>();
  for (const [code] of [
    ...payments.map((row) => [row.currencyCode] as const),
    ...expenses.map((row) => [row.currencyCode] as const),
    ...payouts.map((row) => [row.currencyCode] as const),
  ]) {
    const normalized = String(code ?? "").toUpperCase();
    if (/^[A-Z]{3}$/.test(normalized)) {
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "SDG";
}

function growthBadge(pct: number | null, t: (key: MessageKey) => string) {
  if (pct === null) {
    return <Badge variant="muted">{t("dash.noPriorMonth")}</Badge>;
  }
  if (pct >= 0) {
    return (
      <Badge variant="success">
        <TrendingUp size={12} aria-hidden />+{pct.toLocaleString("en-GB", { maximumFractionDigits: 1 })}%
      </Badge>
    );
  }
  return (
    <Badge variant="destructive">
      <TrendingDown size={12} aria-hidden />
      {pct.toLocaleString("en-GB", { maximumFractionDigits: 1 })}%
    </Badge>
  );
}

export function FinanceDashboardClient({
  initialStats,
  initialPayments,
  initialExpenses,
  initialPayouts,
  initialError,
}: {
  initialStats: FinanceDashboardStats | null;
  initialPayments: ApiFinancePayment[];
  initialExpenses: ApiFinanceExpense[];
  initialPayouts: ApiPayout[];
  initialError: string;
}) {
  const { t } = useI18n();
  const [stats, setStats] = React.useState(initialStats);
  const [payments, setPayments] = React.useState(initialPayments);
  const [expenses, setExpenses] = React.useState(initialExpenses);
  const [payouts, setPayouts] = React.useState(initialPayouts);
  const [refreshing, setRefreshing] = React.useState(false);
  const [refreshError, setRefreshError] = React.useState("");

  const currency = React.useMemo(
    () => pickPrimaryCurrency(payments, expenses, payouts),
    [payments, expenses, payouts],
  );

  const completedPayments = React.useMemo(
    () => payments.filter(isCompletedPayment),
    [payments],
  );

  const revenueByMonth = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const payment of completedPayments) {
      const key = monthKeyOf(payment.paidAt);
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + payment.amount);
    }
    return map;
  }, [completedPayments]);

  const monthGrowth = React.useMemo(() => {
    const now = new Date();
    const currentKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const previousKey = `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, "0")}`;
    const current = revenueByMonth.get(currentKey) ?? 0;
    const prior = revenueByMonth.get(previousKey) ?? 0;
    const pct =
      prior > 0 ? Math.round(((current - prior) / prior) * 1000) / 10 : current > 0 ? 100 : null;
    return { current, prior, pct };
  }, [revenueByMonth]);

  const flowData = React.useMemo(() => {
    const months = lastMonthBuckets(6);
    const expenseByMonth = new Map<string, number>();
    for (const expense of expenses) {
      const normalized = expense.status?.toLowerCase();
      if (normalized !== "approved" && normalized !== "paid") continue;
      const key = monthKeyOf(expense.incurredAt);
      if (!key) continue;
      expenseByMonth.set(key, (expenseByMonth.get(key) ?? 0) + expense.amount);
    }
    const payrollByMonth = new Map<string, number>();
    for (const payout of payouts) {
      if (payout.status?.toLowerCase() !== "paid") continue;
      const key = monthKeyOf(payout.paidAt);
      if (!key) continue;
      payrollByMonth.set(key, (payrollByMonth.get(key) ?? 0) + payout.netAmount);
    }
    return months.map((bucket) => ({
      label: bucket.label,
      revenue: Math.round((revenueByMonth.get(bucket.key) ?? 0) * 100) / 100,
      expenses: Math.round((expenseByMonth.get(bucket.key) ?? 0) * 100) / 100,
      payroll: Math.round((payrollByMonth.get(bucket.key) ?? 0) * 100) / 100,
    }));
  }, [expenses, payouts, revenueByMonth]);

  const collectionData = React.useMemo(() => {
    const buckets: { label: string; amount: number }[] = [];
    const byKind = new Map<string, number>();
    const installments = new Map<number, number>();
    for (const payment of completedPayments) {
      const kind = payment.allocationKind;
      if (kind === "installment" && payment.installmentNo != null) {
        installments.set(
          payment.installmentNo,
          (installments.get(payment.installmentNo) ?? 0) + payment.amount,
        );
      } else {
        byKind.set(kind, (byKind.get(kind) ?? 0) + payment.amount);
      }
    }
    for (const [kind, labelKey] of [
      ["registration", "dash.registration"],
      ["lump_sum", "dash.lumpSum"],
      ["transport", "dash.transport"],
    ] as const) {
      const amount = byKind.get(kind);
      if (amount) buckets.push({ label: t(labelKey), amount: Math.round(amount * 100) / 100 });
    }
    const installmentKeys = [...installments.keys()].sort((a, b) => a - b);
    for (const key of installmentKeys) {
      buckets.push({
        label: t("dash.installment", { no: key }),
        amount: Math.round((installments.get(key) ?? 0) * 100) / 100,
      });
    }
    return buckets;
  }, [completedPayments, t]);

  const expenseDonutData = React.useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const expense of expenses) {
      const normalized = expense.status?.toLowerCase();
      if (normalized !== "approved" && normalized !== "paid") continue;
      const name = expense.categoryName || t("fin.uncategorized");
      byCategory.set(name, (byCategory.get(name) ?? 0) + expense.amount);
    }
    return [...byCategory.entries()]
      .map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenses, t]);

  const donutConfig = React.useMemo(() => {
    const config: ChartConfig = {};
    expenseDonutData.forEach((slice, index) => {
      config[slice.name] = {
        label: slice.name,
        color: DONUT_PALETTE[index % DONUT_PALETTE.length],
      };
    });
    return config;
  }, [expenseDonutData]);

  const activity = stats?.recentActivity ?? [];

  function clearAll() {
    setStats(null);
    setPayments([]);
    setExpenses([]);
    setPayouts([]);
  }

  async function refreshDashboard() {
    setRefreshing(true);
    setRefreshError("");
    try {
      const [nextStats, nextPayments, nextExpenses, nextPayouts] = await Promise.all([
        getFinanceDashboard().catch(() => null),
        listFinancePayments().catch(() => null),
        listFinanceExpenses().catch(() => null),
        listFinancePayouts().catch(() => null),
      ]);
      const failures: string[] = [];
      if (!nextStats) failures.push(t("dash.partStats"));
      if (!nextPayments) failures.push(t("dash.partPayments"));
      if (!nextExpenses) failures.push(t("dash.partExpenses"));
      if (!nextPayouts) failures.push(t("dash.partPayouts"));

      clearAll();
      if (nextStats) setStats(nextStats);
      if (nextPayments) setPayments(nextPayments);
      if (nextExpenses) setExpenses(nextExpenses);
      if (nextPayouts) setPayouts(nextPayouts);

      if (failures.length > 0) {
        throw new Error(t("dash.refreshFailures", { list: failures.join("، ") }));
      }
    } catch (cause) {
      const refreshPrefix = t("dash.refreshFailures", { list: "" }).trim();
      setRefreshError(
        cause instanceof Error && cause.message.startsWith(refreshPrefix)
          ? cause.message
          : academicErrorMessage(cause, t("dash.refreshFailed")),
      );
    } finally {
      setRefreshing(false);
    }
  }

  const statusBar = initialError || refreshError ? (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <span>{refreshError || initialError}</span>
      <Button type="button" variant="outline" size="sm" onClick={() => void refreshDashboard()} disabled={refreshing}>
        {t("common.retry")}
      </Button>
    </div>
  ) : null;

  const showSkeletons = refreshing || (!stats && !initialError);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("fin.breadcrumb")}
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Wallet size={20} className="text-primary" aria-hidden /> {t("dash.title")}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <School size={14} aria-hidden />
            <span>
              {stats?.tenant.name ? t("dash.overviewFor", { school: stats.tenant.name }) : t("dash.liveOverview")}
            </span>
            {stats ? (
              <span aria-hidden>·</span>
            ) : null}
            {stats ? (
              <span className="tabular-nums">
                {t("dash.activeCounts", { students: stats.totalStudents, teachers: stats.totalTeachers })}
              </span>
            ) : null}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void refreshDashboard()} disabled={refreshing}>
          {refreshing ? (
            <Loader2 size={14} className="animate-spin" aria-hidden />
          ) : (
            <RefreshCw size={14} aria-hidden />
          )}
          {refreshing ? t("fin.refreshing") : t("fin.refresh")}
        </Button>
      </div>

      {statusBar}

      <div className="flex flex-wrap gap-2">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className={buttonVariants({ variant: "outline" })}
          >
            <action.icon size={14} aria-hidden />
            {t(action.labelKey)}
          </Link>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {showSkeletons && !stats ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-xl border bg-card p-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="mt-3 h-8 w-40" />
              <Skeleton className="mt-3 h-2.5 w-44" />
            </div>
          ))
        ) : (
          <>
            <MetricCard
              label={t("dash.metricRevenue")}
              value={formatMoney(stats?.totalCollected ?? 0, currency)}
              badge={growthBadge(monthGrowth.pct, t)}
              caption={t("dash.metricRevenueCaption", {
                current: formatMoney(monthGrowth.current, currency),
                prior: formatMoney(monthGrowth.prior, currency),
              })}
            />
            <MetricCard
              label={t("dash.metricOutstanding")}
              value={
                stats?.outstandingFeeBalance != null
                  ? formatMoney(stats.outstandingFeeBalance, currency)
                  : "-"
              }
              caption={
                stats?.outstandingFeeBalance != null
                  ? t("dash.metricOutstandingCaption", { count: stats.totalStudents })
                  : t("dash.unavailable")
              }
            />
            <MetricCard
              label={t("dash.metricExpenses")}
              value={formatMoney(stats?.expenses ?? 0, currency)}
              caption={
                stats
                  ? t("dash.metricExpensesCaption", { payroll: formatMoney(stats.payroll, currency) })
                  : t("dash.metricExpensesCaptionFallback")
              }
            />
            <MetricCard
              label={t("dash.metricNet")}
              value={formatMoney(stats?.netCashFlow ?? 0, currency)}
              valueClassName={
                (stats?.netCashFlow ?? 0) >= 0 ? "text-success" : "text-destructive"
              }
              caption={
                stats
                  ? t("dash.metricNetCaption", {
                      revenue: formatMoney(stats.totalCollected, currency),
                      outflows: formatMoney(stats.outflows, currency),
                    })
                  : t("dash.metricNetCaptionFallback")
              }
            />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="gap-0 lg:col-span-2">
          <CardHeader className="border-b">
            <CardTitle>{t("dash.cashFlowTitle")}</CardTitle>
            <CardDescription>
              {t("dash.cashFlowDesc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {showSkeletons && payments.length === 0 ? (
              <Skeleton className="h-[300px] w-full" />
            ) : (
              <ChartContainer config={buildCashFlowConfig(t)} className="h-[300px] w-full">
                <AreaChart data={flowData} margin={{ left: 4, right: 8, top: 12 }}>
                  <defs>
                    <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.7} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="fillExpenses" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="fillPayroll" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={64}
                    tickFormatter={(value: number) =>
                      formatCompactMoney(value, currency)
                    }
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value) => formatMoney(Number(value), currency)}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Area
                    dataKey="revenue"
                    type="monotone"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#fillRevenue)"
                  />
                  <Area
                    dataKey="expenses"
                    type="monotone"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    fill="url(#fillExpenses)"
                  />
                  <Area
                    dataKey="payroll"
                    type="monotone"
                    stroke="#0d9488"
                    strokeWidth={2}
                    fill="url(#fillPayroll)"
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="border-b">
            <CardTitle>{t("dash.expenseMixTitle")}</CardTitle>
            <CardDescription>{t("dash.expenseMixDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {showSkeletons && expenses.length === 0 ? (
              <Skeleton className="mx-auto h-[300px] w-[280px] rounded-full" />
            ) : expenseDonutData.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={ReceiptText}
                  title={t("dash.noApprovedExpenses")}
                  description={t("dash.noApprovedDesc")}
                />
              </div>
            ) : (
              <>
                <ChartContainer config={donutConfig} className="mx-auto h-[300px] w-full max-w-[320px]">
                  <PieChart>
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          hideLabel
                          formatter={(value) => formatMoney(Number(value), currency)}
                        />
                      }
                    />
                    <Pie
                      data={expenseDonutData}
                      dataKey="amount"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={100}
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {expenseDonutData.map((slice, index) => (
                        <Cell
                          key={slice.name}
                          fill={DONUT_PALETTE[index % DONUT_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {expenseDonutData.slice(0, 4).map((slice, index) => (
                    <Badge key={slice.name} variant="outline" className="items-center">
                      <span
                        aria-hidden
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: DONUT_PALETTE[index % DONUT_PALETTE.length] }}
                      />
                      {slice.name}
                    </Badge>
                  ))}
                  {expenseDonutData.length > 4 ? (
                    <Badge variant="muted">{t("dash.more", { count: expenseDonutData.length - 4 })}</Badge>
                  ) : null}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="gap-0">
          <CardHeader className="border-b">
            <CardTitle>{t("dash.collectionTitle")}</CardTitle>
            <CardDescription>
              {t("dash.collectionDesc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            {showSkeletons && payments.length === 0 ? (
              <Skeleton className="h-[280px] w-full" />
            ) : collectionData.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={ReceiptText}
                  title={t("dash.collectionEmpty")}
                  description={t("dash.collectionEmptyDesc")}
                />
              </div>
            ) : (
              <ChartContainer config={buildCollectionConfig(t)} className="h-[280px] w-full">
                <BarChart data={collectionData} margin={{ left: 4, right: 8, top: 12 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    angle={-30}
                    textAnchor="end"
                    height={64}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={64}
                    tickFormatter={(value: number) =>
                      formatCompactMoney(value, currency)
                    }
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        hideLabel
                        formatter={(value) => formatMoney(Number(value), currency)}
                      />
                    }
                  />
                  <Bar dataKey="amount" fill="#14b8a6" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="border-b">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>{t("dash.recentActivity")}</CardTitle>
                <CardDescription>
                  {t("dash.recentActivityDesc")}
                </CardDescription>
              </div>
              <Badge variant="muted" className="tabular-nums">
                {activity.length}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {showSkeletons && !stats ? (
              <div className="space-y-2 p-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-2 h-3 w-9/12" />
                <Skeleton className="h-3 w-10/12" />
                <Skeleton className="h-3 w-8/12" />
              </div>
            ) : activity.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={CircleCheck}
                  title={t("dash.noActivity")}
                  description={t("dash.noActivityDesc")}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="border-b bg-muted/40">
                    <tr>
                      <th className="h-10 px-4 text-start align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {t("dash.colType")}
                      </th>
                      <th className="h-10 px-3 text-start align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {t("dash.colDetails")}
                      </th>
                      <th className="h-10 px-3 text-start align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {t("dash.colDate")}
                      </th>
                      <th className="h-10 px-4 text-end align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {t("dash.colAmount")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.slice(0, 10).map((entry, index) => (
                      <ActivityRow
                        key={`${entry.type}-${entry.at ?? index}-${index}`}
                        entry={entry}
                        currency={currency}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
          <CardFooter className="border-t text-xs text-muted-foreground">
            {t("dash.newestEvents")}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  badge,
  caption,
  valueClassName,
}: {
  label: string;
  value: string;
  badge?: React.ReactNode;
  caption: string;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        {badge}
      </div>
      <p
        className={`mt-1.5 break-words text-2xl font-semibold tabular-nums ${valueClassName ?? ""}`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{caption}</p>
    </div>
  );
}

function ActivityRow({ entry, currency }: { entry: FinanceDashboardActivity; currency: string }) {
  const { t } = useI18n();
  const typeMeta = ACTIVITY_TYPE_META[entry.type?.toLowerCase()];
  const meta = typeMeta
    ? { label: t(typeMeta.labelKey), variant: typeMeta.variant }
    : { label: entry.type || t("dash.activityEvent"), variant: "muted" as BadgeVariant };
  const amount = entry.amount;
  const positive = amount >= 0;

  return (
    <tr className="border-b transition-colors last:border-0 hover:bg-muted/40">
      <td className="px-4 py-2.5 align-middle">
        <Badge variant={meta.variant}>{meta.label}</Badge>
      </td>
      <td className="max-w-[240px] px-3 py-2.5 align-middle">
        <span className="block truncate font-medium" title={entry.title}>
          {entry.title || "-"}
        </span>
        <span className="block truncate text-xs text-muted-foreground" title={entry.method}>
          {entry.method && entry.method !== "-" ? t("dash.method", { method: entry.method }) : "-"}
        </span>
      </td>
      <td className="px-3 py-2.5 align-middle whitespace-nowrap text-muted-foreground">
        {formatDateTime(entry.at)}
      </td>
      <td
        className={`px-4 py-2.5 text-end align-middle font-semibold tabular-nums ${
          positive ? "text-success" : "text-destructive"
        }`}
      >
        <bdi dir="ltr">
          {positive ? "+" : "-"}
          {formatMoney(Math.abs(amount), currency)}
        </bdi>
      </td>
    </tr>
  );
}
