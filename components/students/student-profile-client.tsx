"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, GraduationCap, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { DocumentViewer } from "@/components/students/document-viewer";
import { StudentAvatar } from "@/components/students/student-avatar";
import type {
  ApiSchoolClass,
  ApiStudent,
  ApiStudentAttendanceRecord,
  ApiStudentGuardianLink,
  ApiTimetableEntry,
} from "@/lib/api/types";
import { currentClassLabel, studentFullName } from "@/lib/api/mappers";
import { toTitleCase } from "@/lib/text";
import { ageFromDob, formatAcademicDate } from "@/lib/format";
import { studentStatusBadgeVariant } from "@/lib/student-status";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

/**
 * Mirrors the Academic Affairs student profile (components/students/
 * student-detail-client.tsx there) in read-only form: same header card,
 * Info rows, guardians table body, attendance summary math and document
 * slots — restructured into the prompt-spec's three tabs with every
 * action card, edit button and menu removed.
 */

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <p>
      <span className="text-muted-foreground">{label}:</span> {value ?? "—"}
    </p>
  );
}

const DOC_SLOTS: Array<{ type: string; titleKey: MessageKey; required: boolean }> = [
  { type: "PROFILE_IMAGE", titleKey: "students.docProfileImage", required: false },
  { type: "NATIONAL_NUMBER", titleKey: "students.docNationalNumber", required: true },
  { type: "NATIONAL_CARD", titleKey: "students.docNationalCard", required: true },
  { type: "PASSPORT", titleKey: "students.docPassport", required: false },
];

const DAY_KEYS_LABEL: MessageKey[] = ["students.daySunday", "students.dayMonday", "students.dayTuesday", "students.dayWednesday", "students.dayThursday", "students.dayFriday", "students.daySaturday"];
const DAY_KEYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export function StudentProfileClient({
  student: initialStudent,
  error,
  initialGuardians,
  initialAttendance,
  initialClass,
  initialTimetable,
}: {
  student: ApiStudent | null;
  error?: string;
  initialGuardians: ApiStudentGuardianLink[];
  initialAttendance: ApiStudentAttendanceRecord[];
  initialClass: ApiSchoolClass | null;
  initialTimetable: ApiTimetableEntry[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [tab, setTab] = React.useState("personal");
  const student = initialStudent;

  if (!student) {
    return (
      <EmptyState
        title={t("students.notFound")}
        description={error || t("students.errorLoadRecord")}
        action={{ label: t("students.back"), onClick: () => router.push("/academic/students") }}
      />
    );
  }

  const documents = student.documents ?? [];

  return (
    <div className="space-y-4">
      <div>
        <Button variant="ghost" size="sm" className="px-0" onClick={() => router.push("/academic/students")}>
          <ArrowLeft size={14} className="rtl:-scale-x-100" aria-hidden /> {t("students.back")}
        </Button>
        <div className="mt-3 flex items-start gap-4">
          <StudentAvatar student={student} size="lg" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold">{toTitleCase(studentFullName(student))}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              <bdi dir="ltr" className="tabular-nums">{student.roleNumber || "—"}</bdi> · <bdi>{currentClassLabel(student) === "—" ? "—" : currentClassLabel(student)}</bdi> · <bdi dir="ltr">{student.status || "—"}</bdi>
            </p>
          </div>
          <div className="ms-auto shrink-0">
            <Badge variant={studentStatusBadgeVariant(student.status)}>{student.status}</Badge>
          </div>
        </div>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList>
          <TabsTrigger value="personal">{t("students.tabPersonal")}</TabsTrigger>
          <TabsTrigger value="academic">{t("students.tabAcademic")}</TabsTrigger>
          <TabsTrigger value="documents">{t("students.tabDocuments", { count: documents.length })}</TabsTrigger>
        </TabsList>
        <TabsContent value="personal">
          <PersonalTab student={student} guardians={initialGuardians} />
        </TabsContent>
        <TabsContent value="academic">
          <AcademicTab student={student} schoolClass={initialClass} timetable={initialTimetable} attendance={initialAttendance} />
        </TabsContent>
        <TabsContent value="documents">
          <DocumentsTab documents={documents} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PersonalTab({ student, guardians }: { student: ApiStudent; guardians: ApiStudentGuardianLink[] }) {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">{t("students.info")}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <Info label={t("students.roleNumber")} value={<bdi dir="ltr" className="font-mono text-xs tabular-nums">{student.roleNumber}</bdi>} />
            <Info label={t("students.gender")} value={student.gender ?? "—"} />
            <Info
              label={t("students.dateOfBirth")}
              value={student.dateOfBirth ? formatAcademicDate(student.dateOfBirth) : "—"}
            />
            <Info label={t("students.age")} value={ageFromDob(student.dateOfBirth) != null ? <bdi dir="ltr" className="tabular-nums">{String(ageFromDob(student.dateOfBirth))}</bdi> : "—"} />
            {/* The student model has no blood-group field; the row stays per spec with an em-dash. */}
            <Info label={t("students.bloodGroup")} value="—" />
            <Info label={t("students.educationLevel")} value={<bdi>{student.educationLevel ?? "—"}</bdi>} />
            <Info label={t("students.grade")} value={<bdi>{student.grade ?? "—"}</bdi>} />
            <Info label={t("students.mother")} value={student.motherFullname ? <bdi>{toTitleCase(student.motherFullname)}</bdi> : "—"} />
            <Info label={t("students.father")} value={student.fatherFullname ? <bdi>{toTitleCase(student.fatherFullname)}</bdi> : "—"} />
            <Info label={t("students.joined")} value={<bdi dir="ltr">{formatAcademicDate(student.admissionDate ?? student.createdAt)}</bdi>} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">{t("students.contactInfo")}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <Info label={t("students.residenceAddress")} value={<bdi>{student.address ?? "—"}</bdi>} />
            <Info label={t("people.colPhone")} value={student.phone ? <bdi dir="ltr" className="font-mono text-xs tabular-nums">{student.phone}</bdi> : "—"} />
            <Info label={t("students.formerSchool")} value={<bdi>{student.formerSchoolName ?? "—"}</bdi>} />
            <Info label={t("students.transferred")} value={student.isTransferred ? t("common.yes") : t("common.no")} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2"><UserRound size={14} aria-hidden /> {t("students.guardians")}</CardTitle>
        </CardHeader>
        <CardContent>
          {guardians.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("students.noGuardians")}</p>
          ) : (
            <GuardiansTable links={guardians} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

type GuardianRow = {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  guardianNumber: string;
  primary: boolean;
  emergency: boolean;
  canPickup: boolean;
};

function GuardiansTable({ links }: { links: ApiStudentGuardianLink[] }) {
  const { t } = useI18n();
  const rows: GuardianRow[] = links.map((link) => ({
    id: link.guardianId,
    name: toTitleCase(`${link.guardian.firstName} ${link.guardian.lastName ?? ""}`),
    relationship: link.relationship,
    phone: link.guardian.phone ?? "—",
    guardianNumber: link.guardian.guardianNumber ?? "—",
    primary: link.isPrimary,
    emergency: link.emergencyContact,
    canPickup: link.canPickup,
  }));
  const columns: Column<GuardianRow>[] = [
    {
      id: "name",
      header: t("people.colName"),
      accessor: (row) => (
        <span>
          <span className="block font-medium">{row.name}</span>
          {toTitleCase(row.relationship) !== "Guardian" ? <span className="block text-xs font-normal text-muted-foreground">{toTitleCase(row.relationship)}</span> : null}
        </span>
      ),
      sortable: true,
    },
    { id: "guardianNumber", header: t("students.guardianId"), accessor: (row) => <bdi dir="ltr" className="font-mono text-xs tabular-nums">{row.guardianNumber}</bdi> },
    { id: "phone", header: t("people.colPhone"), accessor: (row) => <bdi dir="ltr" className="font-mono text-xs tabular-nums">{row.phone}</bdi> },
    {
      id: "flags",
      header: t("students.flags"),
      accessor: (row) => (
        <span className="flex flex-wrap gap-1">
          {row.primary ? <Badge variant="secondary">{t("students.primary")}</Badge> : null}
          {row.emergency ? <Badge variant="warning">{t("students.emergency")}</Badge> : null}
          {row.canPickup ? <Badge variant="outline">{t("students.canPickup")}</Badge> : null}
          {!row.primary && !row.emergency && !row.canPickup ? <span className="text-muted-foreground">—</span> : null}
        </span>
      ),
    },
  ];
  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      emptyTitle={t("students.noGuardiansLinked")}
      emptyDescription={t("students.noGuardiansLinkedDesc")}
    />
  );
}

function AcademicTab({
  student,
  schoolClass,
  timetable,
  attendance,
}: {
  student: ApiStudent;
  schoolClass: ApiSchoolClass | null;
  timetable: ApiTimetableEntry[];
  attendance: ApiStudentAttendanceRecord[];
}) {
  const { t } = useI18n();
  // Attendance rule (mirrored from the academic AttendanceTab): PRESENT +
  // LATE count as attended; EXCUSED sessions are excluded from the rate
  // denominator; unknown statuses count toward the total but not attended.
  const summary = React.useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    let other = 0;
    for (const record of attendance) {
      if (record.status === "PRESENT") present++;
      else if (record.status === "ABSENT") absent++;
      else if (record.status === "LATE") late++;
      else if (record.status === "EXCUSED") excused++;
      else other++;
    }
    const total = present + absent + late + excused + other;
    const denominator = total - excused;
    return {
      total,
      present,
      absent,
      late,
      excused,
      percentage: denominator > 0 ? Math.round(((present + late) / denominator) * 100) : 0,
    };
  }, [attendance]);

  const periods = React.useMemo(
    () => timetable.filter((entry) => !entry.isBreak).sort((a, b) => a.periodNo - b.periodNo),
    [timetable],
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><GraduationCap size={14} aria-hidden /> {t("students.homeroomEnrollment")}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <Info label={t("students.class")} value={<bdi>{currentClassLabel(student) === "—" ? "—" : currentClassLabel(student)}</bdi>} />
            <Info label={t("students.track")} value={
              (() => {
                const track = student.enrollments?.[0]?.schoolClass?.track;
                if (!track) return "—";
                return <Badge variant="outline">{track === "SCIENCE" ? t("students.science") : t("students.art")}</Badge>;
              })()
            } />
            <Info label={t("students.educationLevel")} value={<bdi>{student.educationLevel ?? "—"}</bdi>} />
            <Info label={t("students.enrollmentStatus")} value={<bdi dir="ltr">{student.enrollments?.[0]?.status ?? "—"}</bdi>} />
            <Info label={t("students.homeroomTeacher")} value={schoolClass?.classTeacher?.user ? <bdi>{toTitleCase(`${schoolClass.classTeacher.user.firstName} ${schoolClass.classTeacher.user.lastName ?? ""}`)}</bdi> : "—"} />
            <Info label={t("students.classSize")} value={schoolClass?.counts?.students != null ? <bdi dir="ltr" className="tabular-nums">{String(schoolClass.counts.students)}</bdi> : "—"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">{t("students.attendanceSummary")}</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-2xl font-semibold"><bdi dir="ltr" className="tabular-nums">{summary.percentage}%</bdi></p>
                <p className="text-xs text-muted-foreground">{t("students.attendanceRate")}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <p className="text-sm"><span className="block text-lg font-semibold"><bdi dir="ltr" className="tabular-nums">{summary.absent}</bdi></span><span className="text-xs text-muted-foreground">{t("students.daysAbsent")}</span></p>
                <p className="text-sm"><span className="block text-lg font-semibold"><bdi dir="ltr" className="tabular-nums">{summary.late}</bdi></span><span className="text-xs text-muted-foreground">{t("students.daysLate")}</span></p>
                <p className="text-sm"><span className="block text-lg font-semibold"><bdi dir="ltr" className="tabular-nums">{summary.excused}</bdi></span><span className="text-xs text-muted-foreground">{t("students.excused")}</span></p>
                <p className="text-sm"><span className="block text-lg font-semibold"><bdi dir="ltr" className="tabular-nums">{summary.total}</bdi></span><span className="text-xs text-muted-foreground">{t("students.sessionsRecorded")}</span></p>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("students.excusedNote")}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><CalendarDays size={14} aria-hidden /> {t("students.classSchedule")}</CardTitle></CardHeader>
        <CardContent>
          {periods.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("students.noTimetable")}</p>
          ) : (
            <div className="space-y-2">
              {DAY_KEYS.map((day, index) => {
                const dayEntries = periods.filter((entry) => entry.dayOfWeek.toUpperCase().startsWith(day.slice(0, 3)));
                if (dayEntries.length === 0) return null;
                return (
                  <div key={day} className="rounded-lg border p-3">
                    <p className="text-xs font-medium text-muted-foreground">{t(DAY_KEYS_LABEL[index])}</p>
                    <ul className="mt-1 grid gap-1 text-sm sm:grid-cols-2">
                      {dayEntries.map((entry) => (
                        <li key={entry.id} className="flex flex-wrap gap-x-2">
                          <span className="font-mono text-xs text-muted-foreground"><bdi dir="ltr">{t("students.periodShort", { no: entry.periodNo })}</bdi></span>
                          <span className="font-medium"><bdi>{entry.subject?.name ?? "—"}</bdi></span>
                          <span className="text-muted-foreground">
                            {entry.teacher?.user ? `· ${toTitleCase(`${entry.teacher.user.firstName} ${entry.teacher.user.lastName ?? ""}`)}` : ""}
                            {entry.room ? ` · ${entry.room}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DocumentsTab({ documents }: { documents: NonNullable<ApiStudent["documents"]> }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {DOC_SLOTS.map((slot) => {
        const doc = documents.find((d) => d.documentType === slot.type);
        if (!doc) {
          return (
            <Card key={slot.type}>
              <CardContent className="p-4">
                <p className="text-sm font-medium">{t(slot.titleKey)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {slot.required ? t("students.docRequiredMissing") : t("students.docNotProvided")}
                </p>
              </CardContent>
            </Card>
          );
        }
        return (
          <Card key={slot.type}>
            <CardContent className="space-y-3 p-4">
              <div>
                <p className="text-sm font-medium">{t(slot.titleKey)}</p>
                <p className="text-xs text-muted-foreground truncate">{doc.originalName}</p>
              </div>
              <DocumentViewer document={doc} />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
