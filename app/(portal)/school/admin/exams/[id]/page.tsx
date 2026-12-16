import { ExamDetailClient } from "@/components/academics/examinations/exam-detail-client";
import { getExam } from "@/lib/api/exams";
import { listExamTypes } from "@/lib/api/exam-types";
import type { ApiExamType } from "@/lib/api/types";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;

  const [examResult, typesResult] = await Promise.allSettled([
    getExam(id),
    listExamTypes(),
  ]);

  const exam = examResult.status === "fulfilled" ? examResult.value : null;
  const examTypes: ApiExamType[] = typesResult.status === "fulfilled" ? typesResult.value : [];

  const messages: string[] = [];
  if (examResult.status === "rejected") {
    messages.push(academicErrorMessage(examResult.reason, dict["exams.loadExam"]));
  }
  if (typesResult.status === "rejected") {
    messages.push(academicErrorMessage(typesResult.reason, dict["exams.loadTypes"]));
  }

  return (
    <ExamDetailClient
      initialExam={exam}
      examTypes={examTypes}
      loadError={messages.join(" ")}
    />
  );
}
