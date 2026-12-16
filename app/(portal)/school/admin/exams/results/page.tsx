import { ResultsWizard } from "@/components/academics/examinations/results-wizard";
import { listExamTypes } from "@/lib/api/exam-types";
import { listExams } from "@/lib/api/exams";
import type { ApiExam, ApiExamType } from "@/lib/api/types";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  const [examsResult, typesResult] = await Promise.allSettled([
    listExams({ page: 1, limit: 200 }),
    listExamTypes(),
  ]);

  const exams: ApiExam[] = examsResult.status === "fulfilled" ? examsResult.value.data : [];
  const examTypes: ApiExamType[] = typesResult.status === "fulfilled" ? typesResult.value : [];

  const messages: string[] = [];
  if (examsResult.status === "rejected") {
    messages.push(academicErrorMessage(examsResult.reason, dict["exams.loadExams"]));
  }
  if (typesResult.status === "rejected") {
    messages.push(academicErrorMessage(typesResult.reason, dict["exams.loadTypes"]));
  }

  return <ResultsWizard exams={exams} examTypes={examTypes} loadError={messages.join(" ")} />;
}
