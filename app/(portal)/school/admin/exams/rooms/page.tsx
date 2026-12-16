import { RoomsClient } from "@/components/academics/examinations/rooms-client";
import { listClasses } from "@/lib/api/classes";
import { listHalls } from "@/lib/api/halls";
import type { ApiHall, ApiSchoolClass } from "@/lib/api/types";
import { academicErrorMessage } from "@/lib/format";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, isPortalLocale } from "@/lib/i18n/config";
import { ar, en } from "@/lib/i18n/messages";

export default async function Page() {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const dict = isPortalLocale(cookieLocale) && cookieLocale === "ar" ? ar : en;
  const [hallsResult, classesResult] = await Promise.allSettled([
    listHalls(),
    listClasses({ page: 1, limit: 999 }),
  ]);

  const halls: ApiHall[] = hallsResult.status === "fulfilled" ? hallsResult.value : [];
  const classes: ApiSchoolClass[] =
    classesResult.status === "fulfilled" ? classesResult.value.data : [];

  const messages: string[] = [];
  if (hallsResult.status === "rejected") {
    messages.push(academicErrorMessage(hallsResult.reason, dict["exams.loadRooms"]));
  }
  if (classesResult.status === "rejected") {
    messages.push(academicErrorMessage(classesResult.reason, dict["exams.loadClasses"]));
  }

  return <RoomsClient initialRooms={halls} initialClasses={classes} loadError={messages.join(" ")} />;
}
