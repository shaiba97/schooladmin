"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  DoorOpen,
  GraduationCap,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAcademicDate } from "@/lib/format";
import { fullName, listTeachers } from "@/lib/api/teachers";
import type { ApiExam, ApiExamSubject, ApiExamType, ApiTeacher } from "@/lib/api/types";
import { examStatusVariant } from "./exams-tab";
import { ExamResultsSection } from "./exam-results-section";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export function subjectLabel(subject: ApiExamSubject | null | undefined, t?: Translator): string {
  const className = subject?.classSubject?.schoolClass?.className;
  const name = subject?.classSubject?.subject?.name ?? (t ? t("exams.subject") : "Subject");
  return className ? `${name} · ${className}` : name;
}

function teacherLabel(subject: ApiExamSubject | null | undefined, teachers: ApiTeacher[]): string {
  const embedded = subject?.classSubject?.teacher?.user;
  if (embedded) {
    return [embedded.firstName, embedded.lastName].filter(Boolean).join(" ") || "—";
  }
  const teacherId = subject?.classSubject?.teacherId;
  if (!teacherId) return "—";
  const match = teachers.find((teacher) => teacher.id === teacherId);
  return match ? fullName(match) : "—";
}

function distinctClassIds(exam: ApiExam | null): string[] {
  return Array.from(
    new Set(
      (exam?.examSubjects ?? [])
        .map((subject) => subject.classSubject?.classId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
}

function conductedBy(
  exam: ApiExam | null,
  teachers: ApiTeacher[],
): { label: string; kind: "TEACHER" | "OFFICE"; userId?: string } {
  const author = exam?.author;
  if (!author) return { label: "", kind: "OFFICE" };
  const teacher = teachers.find(
    (entry) => entry.user?.id === author.id || entry.id === author.id,
  );
  const name = [author.firstName, author.lastName].filter(Boolean).join(" ");
  if (teacher) {
    return { label: name || fullName(teacher), kind: "TEACHER", userId: author.id };
  }
  return { label: "", kind: "OFFICE" };
}

const GRADE_KEYS: Record<number, MessageKey> = {
  1: "exams.grade1",
  2: "exams.grade2",
  3: "exams.grade3",
  6: "exams.grade6",
  7: "exams.grade7",
  8: "exams.grade8",
  9: "exams.grade9",
};

function gradeText(grade: number, t: Translator): string {
  return GRADE_KEYS[grade] ? t(GRADE_KEYS[grade]) : t("exams.gradeValue", { grade });
}

function examTarget(exam: ApiExam | null, t: Translator): {
  level: string;
  grade: string;
  track: string | null;
} {
  for (const subject of exam?.examSubjects ?? []) {
    const schoolClass = subject.classSubject?.schoolClass;
    if (!schoolClass) continue;
    return {
      level:
        schoolClass.educationLevel === "SECONDARY"
          ? t("exams.lvlSecondary")
          : schoolClass.educationLevel === "INTERMEDIATE"
            ? t("exams.lvlIntermediate")
            : "—",
      grade: schoolClass.grade != null ? gradeText(schoolClass.grade, t) : "—",
      track: schoolClass.track ?? null,
    };
  }
  return { level: "—", grade: "—", track: null };
}

export function ExamDetailClient({
  initialExam,
  examTypes,
  loadError,
}: {
  initialExam: ApiExam | null;
  examTypes: ApiExamType[];
  loadError: string;
}) {
  const { t } = useI18n();
  const [teachers, setTeachers] = React.useState<ApiTeacher[]>([]);

  React.useEffect(() => {
    let active = true;
    listTeachers({ limit: 200 })
      .then((page) => {
        if (active) setTeachers(page.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const exam = initialExam;
  const examId = exam?.id ?? "";
  const subjects = exam?.examSubjects ?? [];
  const typeById = React.useMemo(
    () => new Map(examTypes.map((type) => [type.id, type.name])),
    [examTypes],
  );

  const classIds = distinctClassIds(exam);
  const classNames = Array.from(
    new Set(
      subjects
        .map((subject) => subject.classSubject?.schoolClass?.className)
        .filter(Boolean) as string[],
    ),
  );
  const scope =
    classIds.length > 1
      ? t("exams.detail.scopeMulti")
      : classIds.length === 1
        ? t("exams.detail.scopeClass")
        : t("exams.detail.scopeUnclassified");
  const targetLabel =
    classNames.length > 1
      ? `${classNames[0]} ${t("exams.moreClasses", { count: classNames.length - 1 })}`
      : classNames[0] ?? "—";
  const rooms = exam?.examRoomAssignments ?? [];
  const conducted = conductedBy(exam, teachers);
  const target = examTarget(exam, t);
  const seatedCount = rooms.reduce((sum, room) => sum + (room.students?.length ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/school/admin/exams" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft size={14} aria-hidden className="rtl:-scale-x-100" /> {t("exams.wizard.back")}
          </Link>
          <span aria-hidden>/</span>
          <span className="font-mono">{examId.slice(0, 8) || "…"}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight"><bdi>{exam?.name ?? t("exams.exam")}</bdi></h1>
          {exam?.status ? <Badge variant={examStatusVariant(exam.status)}>{exam.status}</Badge> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <Badge variant="outline">{scope}</Badge>
          <span className="font-medium text-foreground/80">{targetLabel}</span>
          {exam?.examTypeId ? (
            <Badge variant="secondary">{typeById.get(exam.examTypeId) ?? t("exams.exam")}</Badge>
          ) : null}
          {exam?.startsOn ? (
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={12} aria-hidden />
              {formatAcademicDate(exam.startsOn)}
              {exam.endsOn && exam.endsOn !== exam.startsOn
                ? ` – ${formatAcademicDate(exam.endsOn)}`
                : ""}
            </span>
          ) : null}
        </div>
      </div>

      {loadError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {loadError}
        </p>
      ) : null}

      {!exam && !loadError ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : exam ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Fact icon={GraduationCap} label={t("exams.wizard.levelLabel")} value={target.level} />
            <Fact
              icon={GraduationCap}
              label={t("exams.wizard.gradeLabel")}
              value={target.grade}
              hint={target.track ? (target.track === "SCIENCE" ? t("exams.trkScience") : t("exams.trkArt")) : undefined}
            />
            <Fact
              icon={Users}
              label={t("exams.detail.studentsSat")}
              value={seatedCount > 0 ? String(seatedCount) : "—"}
              hint={classIds.length > 0 ? t("exams.classCount", { count: classIds.length }) : undefined}
            />
            <Fact
              icon={ShieldCheck}
              label={t("exams.detail.conductedBy")}
              value={conducted.kind === "TEACHER" ? t("exams.detail.teacher") : t("exams.detail.academicAffairs")}
              hint={conducted.kind === "TEACHER" ? conducted.label : t("exams.detail.examOffice")}
            />
          </div>

          <SubjectsCard exam={exam} teachers={teachers} />
          <InvigilatorsCard exam={exam} teachers={teachers} />
          <RoomsCard exam={exam} teachers={teachers} />
          <SeatedStudentsCard exam={exam} />
          <ExamResultsSection exam={exam} />
        </>
      ) : null}
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start gap-3 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
          <Icon size={16} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-sm font-semibold">{value}</p>
          {hint ? <p className="truncate text-xs text-muted-foreground">{hint}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function SubjectsCard({ exam, teachers }: { exam: ApiExam; teachers: ApiTeacher[] }) {
  const { t } = useI18n();
  const subjects = exam.examSubjects ?? [];

  if (subjects.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("exams.detail.subjectsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {t("exams.detail.subjectsEmpty")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t("exams.detail.subjectsTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border divide-y">
          {subjects.map((subject) => (
            <div
              key={subject.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium"><bdi>{subjectLabel(subject, t)}</bdi></p>
                <p className="truncate text-xs text-muted-foreground">
                  <UserRound size={11} className="me-1 inline" aria-hidden />
                  <bdi>{teacherLabel(subject, teachers)}</bdi>
                  {subject.examDate ? t("exams.detail.paperMeta", { date: formatAcademicDate(subject.examDate) }) : ""}
                  {subject.gradingScale?.name ? t("exams.detail.scaleMeta", { name: subject.gradingScale.name }) : ""}
                  {subject.sampleObjectKey ? t("exams.detail.sampleAttached") : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{t("exams.detail.maxBadge", { value: String(subject.maxMarks) })}</Badge>
                {subject.passingMarks != null ? (
                  <Badge variant="outline">{t("exams.detail.passBadge", { value: String(subject.passingMarks) })}</Badge>
                ) : null}
                <Badge variant="secondary">
                  {t("exams.detail.resultCount", { count: subject.results?.length ?? 0 })}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function InvigilatorsCard({ exam, teachers }: { exam: ApiExam; teachers: ApiTeacher[] }) {
  const { t } = useI18n();
  const rows = (exam.examRoomAssignments ?? []).flatMap((room) =>
    (room.invigilators ?? []).map((invigilator) => {
      const teacher =
        invigilator.teacher ??
        teachers.find((entry) => entry.id === invigilator.teacherId) ??
        null;
      return {
        id: invigilator.id,
        name: teacher ? fullName(teacher) : t("exams.detail.invigilator"),
        room: room.hall?.name ?? t("exams.detail.room"),
        employeeNumber: teacher?.employeeNumber ?? null,
      };
    }),
  );

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{t("exams.detail.invigilatorsTitle")}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {t("exams.detail.assignmentCount", { count: rows.length })}
          </p>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("exams.detail.invigilatorsEmpty")}
          </p>
        ) : (
          <div className="rounded-lg border divide-y">
            {rows.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck size={14} className="shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate text-sm font-medium">{row.name}</span>
                  {row.employeeNumber ? (
                    <span className="text-xs text-muted-foreground">#{row.employeeNumber}</span>
                  ) : null}
                </div>
                <Badge variant="secondary">{row.room}</Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SeatedStudentsCard({ exam }: { exam: ApiExam }) {
  const { t } = useI18n();
  const rows: {
    id: string;
    name: string;
    roleNumber: string;
    room: string;
    seat: number | null;
  }[] = [];
  const seen = new Set<string>();

  for (const room of exam.examRoomAssignments ?? []) {
    for (const [index, seat] of (room.students ?? []).entries()) {
      const studentId = seat.student?.id;
      if (studentId) seen.add(studentId);
      rows.push({
        id: seat.id,
        name:
          [seat.student?.firstName, seat.student?.lastName].filter(Boolean).join(" ") || "—",
        roleNumber: seat.student?.roleNumber ?? "—",
        room: room.hall?.name ?? t("exams.detail.room"),
        seat: index + 1,
      });
    }
  }

  // Students can have marks without a seating record; still list every candidate.
  for (const subject of exam.examSubjects ?? []) {
    for (const result of subject.results ?? []) {
      const studentId = result.student?.id ?? result.studentId;
      if (!studentId || seen.has(studentId)) continue;
      seen.add(studentId);
      rows.push({
        id: `result:${result.id}`,
        name:
          [result.student?.firstName, result.student?.lastName].filter(Boolean).join(" ") || "—",
        roleNumber: result.student?.roleNumber ?? "—",
        room: t("exams.detail.notSeated"),
        seat: null,
      });
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{t("exams.detail.seatedTitle")}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {t("exams.detail.candidateCount", { count: rows.length })}
          </p>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("exams.detail.seatedEmpty")}
          </p>
        ) : (
          <div className="max-h-96 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">{t("exams.colStudent")}</th>
                  <th className="px-3 py-2 text-start font-medium">{t("exams.colRoll")}</th>
                  <th className="px-3 py-2 text-start font-medium">{t("exams.colRoom")}</th>
                  <th className="px-3 py-2 text-end font-medium">{t("exams.colSeat")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 font-medium">{row.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{row.roleNumber}</td>
                    <td className="px-3 py-2">{row.room}</td>
                    <td className="px-3 py-2 text-end tabular-nums">{row.seat ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RoomsCard({ exam, teachers }: { exam: ApiExam; teachers: ApiTeacher[] }) {
  const { t } = useI18n();
  const rooms = exam.examRoomAssignments ?? [];
  const studentCount = rooms.reduce((sum, room) => sum + (room.students?.length ?? 0), 0);

  if (rooms.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t("exams.detail.roomsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={DoorOpen}
            title={t("exams.detail.noRoomsTitle")}
            description={t("exams.detail.noRoomsDesc")}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">{t("exams.detail.roomsTitle")}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {t("exams.detail.roomsSummary", { rooms: rooms.length, students: studentCount })}
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {rooms.map((room) => {
          const invigilators = room.invigilators ?? [];
          return (
            <div key={room.id} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium"><bdi>{room.hall?.name ?? t("exams.detail.room")}</bdi></p>
                  <p className="text-xs text-muted-foreground">
                    {t("exams.detail.roomMeta", {
                      seated: room.students?.length ?? 0,
                      capacity: room.hall?.capacity ?? "—",
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {invigilators.length === 0 ? (
                    <Badge variant="warning">{t("exams.detail.noInvigilator")}</Badge>
                  ) : (
                    invigilators.map((invigilator) => {
                      const teacher = invigilator.teacher;
                      const name = teacher
                        ? fullName(teacher)
                        : teachers.find((entry) => entry.id === invigilator.teacherId)
                          ? fullName(teachers.find((entry) => entry.id === invigilator.teacherId)!)
                          : t("exams.detail.invigilator");
                      return (
                        <Badge key={invigilator.id} variant="secondary">
                          <ShieldCheck size={11} className="me-1" aria-hidden />
                          {name}
                        </Badge>
                      );
                    })
                  )}
                  {room.hallId ? (
                    <Link
                      href={`/school/admin/exams/rooms/${room.hallId}`}
                      className="text-xs font-medium underline-offset-4 hover:underline"
                    >
                      {t("exams.detail.manageSeating")}
                    </Link>
                  ) : null}
                </div>
              </div>
              {(room.students?.length ?? 0) > 0 ? (
                <div className="mt-2 max-h-48 overflow-y-auto rounded-md border">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-muted/60 text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5 text-start font-medium">{t("exams.colSeat")}</th>
                        <th className="px-2 py-1.5 text-start font-medium">{t("exams.detail.candidateLabel")}</th>
                        <th className="px-2 py-1.5 text-start font-medium">{t("exams.colRoll")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(room.students ?? []).map((seat, index) => (
                        <tr key={seat.id}>
                          <td className="px-2 py-1 tabular-nums text-muted-foreground">
                            {index + 1}
                          </td>
                          <td className="px-2 py-1 font-medium">
                            {[seat.student?.firstName, seat.student?.lastName]
                              .filter(Boolean)
                              .join(" ") || "—"}
                          </td>
                          <td className="px-2 py-1 text-muted-foreground">
                            {seat.student?.roleNumber ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
