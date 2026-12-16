"use client";

import { CircleCheck, ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { FinanceDashboardActivity } from "@/lib/api/finance";
import { formatMoney } from "@/lib/dashboard-format";
import { useI18n } from "@/lib/i18n/locale-provider";

const ACTIVITY_META: Record<string, { labelKey: "dashboard.activityPayment" | "dashboard.activityExpense" | "dashboard.activityPayroll"; icon: typeof ReceiptText }> = {
  COLLECTION: { labelKey: "dashboard.activityPayment", icon: ReceiptText },
  EXPENSE: { labelKey: "dashboard.activityExpense", icon: ReceiptText },
  PAYROLL: { labelKey: "dashboard.activityPayroll", icon: ReceiptText },
};

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function formatActivityDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : DATE_TIME.format(date);
}

export function ActivityLedger({
  activity,
  currency,
  loading,
}: {
  activity: FinanceDashboardActivity[];
  currency: string;
  loading: boolean;
}) {
  const { t } = useI18n();
  return (
    <Card className="gap-0 lg:col-span-2">
      <CardHeader className="border-b">
        <CardTitle>{t("dashboard.activityTitle")}</CardTitle>
        <CardDescription>{t("dashboard.activityDesc")}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-3 w-10/12" />
            <Skeleton className="h-3 w-8/12" />
          </div>
        ) : activity.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={CircleCheck}
              title={t("dashboard.activityEmptyTitle")}
              description={t("dashboard.activityEmptyDesc")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">{t("dashboard.activityCaption")}</caption>
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="h-10 px-4 text-start align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("dashboard.activityType")}
                  </th>
                  <th className="h-10 px-3 text-start align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("dashboard.activityDetails")}
                  </th>
                  <th className="h-10 px-3 text-start align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("dashboard.activityDate")}
                  </th>
                  <th className="h-10 px-4 text-end align-middle text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("dashboard.activityAmount")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {activity.slice(0, 5).map((entry, index) => {
                  const meta = ACTIVITY_META[entry.type.toUpperCase()] ?? { labelKey: null as never, icon: ReceiptText };
                  const Icon = meta.icon;
                  return (
                    <tr key={`${entry.type}-${entry.at ?? index}-${index}`} className="border-b last:border-b-0 hover:bg-muted/40">
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className="whitespace-nowrap">
                          <Icon size={12} aria-hidden />
                          {meta.labelKey ? t(meta.labelKey) : entry.type}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-foreground/85">{entry.title}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatActivityDate(entry.at)}
                      </td>
                      <td className="px-4 py-2.5 text-end font-medium tabular-nums"><bdi dir="ltr">{formatMoney(entry.amount, currency)}</bdi></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
