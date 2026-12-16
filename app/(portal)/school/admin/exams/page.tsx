import { ExaminationCenterClient } from "@/components/academics/examinations/examination-center-client";
import { listExamTypes } from "@/lib/api/exam-types";
import { listExams } from "@/lib/api/exams";
import { listHalls } from "@/lib/api/halls";
import type { ApiExam, ApiExamType, ApiHall } from "@/lib/api/types";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  const [examsResult, typesResult, hallsResult] = await Promise.allSettled([
    listExams({ page: 1, limit: 200 }),
    listExamTypes(),
    listHalls(),
  ]);

  const exams: ApiExam[] = examsResult.status === "fulfilled" ? examsResult.value.data : [];
  const examTypes: ApiExamType[] = typesResult.status === "fulfilled" ? typesResult.value : [];
  const halls: ApiHall[] = hallsResult.status === "fulfilled" ? hallsResult.value : [];

  const messages: string[] = [];
  if (examsResult.status === "rejected") {
    messages.push(academicErrorMessage(examsResult.reason, dict["exams.loadExams"]));
  }
  if (typesResult.status === "rejected") {
    messages.push(academicErrorMessage(typesResult.reason, dict["exams.loadTypes"]));
  }
  if (hallsResult.status === "rejected") {
    messages.push(academicErrorMessage(hallsResult.reason, dict["exams.loadRooms"]));
  }

  return (
    <ExaminationCenterClient
      exams={exams}
      examTypes={examTypes}
      halls={halls}
      loadError={messages.join(" ")}
    />
  );
}
