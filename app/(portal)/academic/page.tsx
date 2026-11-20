"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

interface Section {
  href: string;
  labelKey: MessageKey;
  summaryKey: MessageKey;
}

const SECTIONS: Section[] = [
  { href: "/academic/students", labelKey: "academic.students.title", summaryKey: "academic.students.subtitle" },
  { href: "/academic/attendance", labelKey: "academic.attendance.title", summaryKey: "academic.attendance.summary" },
  { href: "/school/admin/exams", labelKey: "exams.examCenter.title", summaryKey: "exams.examCenter.subtitle" },
  { href: "/academic/timetable", labelKey: "academic.timetable.title", summaryKey: "academic.timetable.summary" },
];

export default function AcademicPage() {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("academic.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("academic.subtitle")}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => (
          <Link key={section.href} href={section.href} className="transition-opacity hover:opacity-90">
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-base">{t(section.labelKey)}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{t(section.summaryKey)}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
