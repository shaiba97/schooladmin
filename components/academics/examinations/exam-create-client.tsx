"use client";

import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { ApiAcademicYear, ApiExamType, ApiHall, ApiSchoolClass } from "@/lib/api/types";
import { ExamWizardForm } from "@/components/academics/examinations/exam-wizard-form";
import { Button } from "@/components/ui/button";

export function ExamCreateClient({
  years,
  classes,
  examTypes,
  halls,
  error,
}: {
  years: ApiAcademicYear[];
  classes: ApiSchoolClass[];
  examTypes: ApiExamType[];
  halls: ApiHall[];
  error?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
            <RefreshCw size={14} /> {t("exams.examCenter.retry")}
          </Button>
        </div>
      ) : null}
      <ExamWizardForm years={years} classes={classes} examTypes={examTypes} halls={halls} />
    </div>
  );
}