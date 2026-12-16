import { ExamCreateClient } from "@/components/academics/examinations/exam-create-client";
import { listAcademicYears } from "@/lib/api/academic-years";
import { listClasses } from "@/lib/api/classes";
import { listExamTypes } from "@/lib/api/exam-types";
import { listHalls } from "@/lib/api/halls";
import type {
  ApiAcademicYear,
  ApiExamType,
  ApiHall,
  ApiPaginated,
  ApiSchoolClass,
} from "@/lib/api/types";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  const [yearsResult, classesResult, typesResult, hallsResult] = await Promise.allSettled([
    listAcademicYears({ page: 1, limit: 100 }),
    listClasses({ page: 1, limit: 999 }),
    listExamTypes(),
    listHalls(),
  ]);

  const years: ApiAcademicYear[] =
    yearsResult.status === "fulfilled" ? yearsResult.value.data : [];
  const classes: ApiSchoolClass[] =
    classesResult.status === "fulfilled" ? (classesResult.value as ApiPaginated<ApiSchoolClass>).data : [];
  const examTypes: ApiExamType[] = typesResult.status === "fulfilled" ? typesResult.value : [];
  const halls: ApiHall[] = hallsResult.status === "fulfilled" ? hallsResult.value : [];

  const messages: string[] = [];
  if (yearsResult.status === "rejected") {
    messages.push(academicErrorMessage(yearsResult.reason, dict["exams.create.errorYears"]));
  }
  if (classesResult.status === "rejected") {
    messages.push(academicErrorMessage(classesResult.reason, dict["exams.create.errorClasses"]));
  }
  if (typesResult.status === "rejected") {
    messages.push(academicErrorMessage(typesResult.reason, dict["exams.create.errorTypes"]));
  }
  if (hallsResult.status === "rejected") {
    messages.push(academicErrorMessage(hallsResult.reason, dict["exams.create.errorHalls"]));
  }

  const error = messages.length > 0 ? messages.join(" ") : undefined;

  return (
    <ExamCreateClient
      years={years}
      classes={classes}
      examTypes={examTypes}
      halls={halls}
      error={error}
    />
  );
}