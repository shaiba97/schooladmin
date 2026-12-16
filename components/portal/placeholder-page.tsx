"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/locale-provider";

export function PlaceholderPage({ title, description }: { title: string; description?: string }) {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <Card>
        <CardHeader>
          <CardTitle>{t("placeholder.comingSoon")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {description ?? t("placeholder.underConstruction", { title })}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
