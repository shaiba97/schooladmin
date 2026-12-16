import type { Metadata } from "next";
import { TeacherPayoutsClient } from "@/components/financial/teacher-payouts-client";
import { listFinancePayouts, type ApiPayout } from "@/lib/api/payroll";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export const metadata: Metadata = {
  title: "Teacher Payouts | School Admin",
};

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  let payouts: ApiPayout[] = [];
  let loadError = "";

  try {
    payouts = await listFinancePayouts();
  } catch (cause) {
    loadError = academicErrorMessage(cause, dict["payout.errorLoad"]);
  }

  return <TeacherPayoutsClient initialPayouts={payouts} initialError={loadError} />;
}
