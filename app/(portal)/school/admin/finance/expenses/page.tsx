import type { Metadata } from "next";
import { ExpensesClient } from "@/components/financial/expenses-client";
import { listFinanceExpenses, type ApiFinanceExpense } from "@/lib/api/finance";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export const metadata: Metadata = {
  title: "Expenses | School Admin",
};

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  let expenses: ApiFinanceExpense[] = [];
  let loadError = "";

  try {
    expenses = await listFinanceExpenses();
  } catch (cause) {
    loadError = academicErrorMessage(cause, dict["exp.errorLoad"]);
  }

  return <ExpensesClient initialExpenses={expenses} initialError={loadError} />;
}
