import type { Metadata } from "next";
import { FinanceDashboardClient } from "@/components/financial/finance-dashboard-client";
import {
  getFinanceDashboard,
  listFinanceExpenses,
  listFinancePayments,
  type ApiFinanceExpense,
  type ApiFinancePayment,
  type FinanceDashboardStats,
} from "@/lib/api/finance";
import { listFinancePayouts, type ApiPayout } from "@/lib/api/payroll";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export const metadata: Metadata = {
  title: "Financial Dashboard | School Admin",
};

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  let stats: FinanceDashboardStats | null = null;
  let payments: ApiFinancePayment[] = [];
  let expenses: ApiFinanceExpense[] = [];
  let payouts: ApiPayout[] = [];
  const errors: string[] = [];

  const [
    statsResult,
    paymentsResult,
    expensesResult,
    payoutsResult,
  ] = await Promise.all([
    getFinanceDashboard()
      .then((value) => ({ ok: true as const, value }))
      .catch((cause) => ({ ok: false as const, cause })),
    listFinancePayments()
      .then((value) => ({ ok: true as const, value }))
      .catch((cause) => ({ ok: false as const, cause })),
    listFinanceExpenses()
      .then((value) => ({ ok: true as const, value }))
      .catch((cause) => ({ ok: false as const, cause })),
    listFinancePayouts()
      .then((value) => ({ ok: true as const, value }))
      .catch((cause) => ({ ok: false as const, cause })),
  ]);

  if (statsResult.ok) stats = statsResult.value;
  else errors.push(academicErrorMessage(statsResult.cause, dict["dash.refreshFailed"]));

  if (paymentsResult.ok) payments = paymentsResult.value;
  else errors.push(academicErrorMessage(paymentsResult.cause, dict["pay.errorLoad"]));

  if (expensesResult.ok) expenses = expensesResult.value;
  else errors.push(academicErrorMessage(expensesResult.cause, dict["exp.errorLoad"]));

  if (payoutsResult.ok) payouts = payoutsResult.value;
  else errors.push(academicErrorMessage(payoutsResult.cause, dict["payout.errorLoad"]));

  return (
    <FinanceDashboardClient
      initialStats={stats}
      initialPayments={payments}
      initialExpenses={expenses}
      initialPayouts={payouts}
      initialError={errors.join(" · ")}
    />
  );
}
