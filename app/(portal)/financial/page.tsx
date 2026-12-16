"use client";

import { PlaceholderPage } from "@/components/portal/placeholder-page";
import { useI18n } from "@/lib/i18n/locale-provider";

export default function Page() {
  const { t } = useI18n();
  return <PlaceholderPage title={t("placeholder.financialDashboard")} />;
}
