import type { Metadata } from "next";
import { StudentPaymentsClient } from "@/components/financial/student-payments-client";
import { listFinancePayments, type ApiFinancePayment } from "@/lib/api/finance";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export const metadata: Metadata = {
  title: "Student Payments | School Admin",
};

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  let payments: ApiFinancePayment[] = [];
  let loadError = "";

  try {
    payments = await listFinancePayments();
  } catch (cause) {
    loadError = academicErrorMessage(cause, dict["pay.errorLoad"]);
  }

  return <StudentPaymentsClient initialPayments={payments} initialError={loadError} />;
}
