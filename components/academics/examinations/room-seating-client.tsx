"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getHall } from "@/lib/api/halls";
import { assignExamRoom, getExam, listExamRooms, listExams, removeExamRoom } from "@/lib/api/exams";
import { listStudents } from "@/lib/api/students";
import { studentFullName } from "@/lib/api/mappers";
import { academicErrorMessage } from "@/lib/format";
import type { ApiExam, ApiHall, ApiRoomAssignment, ApiStudent } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/locale-provider";

function hallRoomNumber(hallName: string): string | null {
  const match = hallName.match(/Room (\d+)$/);
  return match ? match[1] : null;
}

function studentClassIds(student: ApiStudent): string[] {
  return (student.enrollments ?? [])
    .filter((enrollment) => enrollment.status === "ACTIVE")
    .map((enrollment) => enrollment.schoolClass?.id)
    .filter((id): id is string => typeof id === "string");
}

/**
 * Seating editor for one room. Seating is allocated per exam, so the room is
 * first put in an exam context, then candidates are ticked from the exam's
 * classes. Saving replaces the room's candidate list in seat order.
 */
export function RoomSeatingClient({ hallId }: { hallId: string }) {
  const { t } = useI18n();
  const [hall, setHall] = React.useState<ApiHall | null>(null);
  const [exams, setExams] = React.useState<ApiExam[]>([]);
  const [students, setStudents] = React.useState<ApiStudent[]>([]);
  const [examId, setExamId] = React.useState("");
  const [assignment, setAssignment] = React.useState<ApiRoomAssignment | null>(null);
  const [checkedIds, setCheckedIds] = React.useState<string[]>([]);
  const [examClassIds, setExamClassIds] = React.useState<string[] | null>(null);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState("");
  const [savedNotice, setSavedNotice] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      getHall(hallId),
      listExams({ page: 1, limit: 100 }),
      listStudents({ page: 1, limit: 500, status: "ACTIVE" }),
    ]).then(([hallResult, examsResult, studentsResult]) => {
      if (cancelled) return;
      if (hallResult.status === "rejected") {
        setLoadError(academicErrorMessage(hallResult.reason, t("exams.seating.errLoadRoom")));
      } else {
        setHall(hallResult.value);
      }
      if (examsResult.status === "fulfilled") {
        const rows = examsResult.value.data;
        setExams(rows);
        if (rows.length === 1) setExamId(rows[0].id);
      }
      if (studentsResult.status === "fulfilled") setStudents(studentsResult.value.data);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [hallId, t]);

  React.useEffect(() => {
    setAssignment(null);
    setCheckedIds([]);
    setExamClassIds(null);
    setFormError("");
    setSavedNotice("");
    if (!examId) return;
    let cancelled = false;
    Promise.all([getExam(examId), listExamRooms(examId)])
      .then(([exam, rooms]) => {
        if (cancelled) return;
        const classIds = Array.from(
          new Set(
            (exam.examSubjects ?? [])
              .map((subject) => subject.classSubject?.classId)
              .filter((id): id is string => typeof id === "string"),
          ),
        );
        setExamClassIds(classIds.length > 0 ? classIds : null);
        const mine = rooms.find((room) => room.hallId === hallId) ?? null;
        setAssignment(mine);
        setCheckedIds((mine?.students ?? []).map((row) => row.studentId));
      })
      .catch((cause) => {
        if (!cancelled) {
          setFormError(academicErrorMessage(cause, t("exams.seating.errLoadSeating")));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [examId, hallId, t]);

  const roster = React.useMemo(() => {
    if (!examClassIds) return students;
    return students.filter((student) =>
      studentClassIds(student).some((id) => examClassIds.includes(id)),
    );
  }, [students, examClassIds]);

  const shownStudents = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return roster;
    return roster.filter(
      (student) =>
        studentFullName(student).toLowerCase().includes(query) ||
        (student.roleNumber ?? "").toLowerCase().includes(query),
    );
  }, [roster, search]);

  async function handleSave() {
    if (!examId) {
      setFormError(t("exams.seating.errSelectExam"));
      return;
    }
    setSaving(true);
    setFormError("");
    setSavedNotice("");
    try {
      if (assignment) await removeExamRoom(examId, assignment.id);
      if (checkedIds.length === 0) {
        setAssignment(null);
        setSavedNotice(t("exams.seating.clearedNotice"));
      } else {
        const updated = await assignExamRoom(examId, { hallId, studentIds: checkedIds });
        setAssignment(updated);
        setCheckedIds((updated.students ?? []).map((row) => row.studentId));
        setSavedNotice(
          t("exams.seating.savedNotice", { count: (updated.students ?? []).length }),
        );
      }
    } catch (cause) {
      setFormError(academicErrorMessage(cause, t("exams.seating.errSave")));
      listExamRooms(examId)
        .then((rooms) => {
          const mine = rooms.find((room) => room.hallId === hallId) ?? null;
          setAssignment(mine);
          setCheckedIds((mine?.students ?? []).map((row) => row.studentId));
        })
        .catch(() => undefined);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!hall) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
      >
        <p className="font-medium">{t("exams.seating.notFound")}</p>
        <Link href="/school/admin/exams/rooms" className="mt-2 inline-block text-sm underline">
          {t("exams.seating.backToRooms")}
        </Link>
      </div>
    );
  }

  const seated = assignment?.students?.length ?? 0;
  const overCapacity = seated > hall.capacity;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/school/admin/exams/rooms"
            className="-ms-2 mb-1 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={14} aria-hidden className="rtl:-scale-x-100" /> {t("exams.seating.rooms")}
          </Link>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("exams.rooms.eyebrow")}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">
            <bdi>{hall.name}</bdi>
            {hallRoomNumber(hall.name) ? (
              <span className="font-normal text-muted-foreground">
                {t("exams.seating.roomNumber", { number: hallRoomNumber(hall.name) ?? "" })}
              </span>
            ) : null}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant={overCapacity ? "warning" : "outline"}>
              {t("exams.rooms.capacityMeta", { capacity: hall.capacity })}
            </Badge>
            <span>{hall.type === "VIRTUAL" ? t("exams.seating.virtualRoom") : t("exams.seating.physicalRoom")}</span>
            {examId ? <span>{t("exams.seating.seatedCount", { count: seated })}</span> : null}
          </p>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("exams.seating.contextTitle")}</CardTitle>
          <CardDescription>{t("exams.seating.contextDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {exams.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("exams.seating.noExamsA")}
              <Link href="/school/admin/exams/create" className="font-medium underline">
                {t("exams.seating.examWizardLink")}
              </Link>
              .
            </p>
          ) : (
            <div className="space-y-2">
              <Select value={examId} onValueChange={setExamId}>
                <SelectTrigger aria-label={t("exams.seating.examAria")}>
                  <SelectValue placeholder={t("exams.seating.selectExam")} />
                </SelectTrigger>
                <SelectContent>
                  {exams.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {examId && assignment ? (
                <p className="text-xs text-muted-foreground">
                  {t("exams.seating.currentlySeated", { count: seated })}
                </p>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm">{t("exams.seating.allocationTitle")}</CardTitle>
              <CardDescription>
                {examClassIds
                  ? t("exams.seating.allocationDescScoped")
                  : t("exams.seating.allocationDescAll")}
              </CardDescription>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <div className="relative w-full sm:max-w-xs">
                <Search
                  size={14}
                  className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("exams.seating.searchPlaceholder")}
                  aria-label={t("exams.seating.searchAria")}
                  className="ps-8"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={shownStudents.length === 0 || saving}
                  onClick={() =>
                    setCheckedIds((current) =>
                      Array.from(new Set([...current, ...shownStudents.map((student) => student.id)])),
                    )
                  }
                >
                  {t("exams.seating.seatAll")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={checkedIds.length === 0 || saving}
                  onClick={() => setCheckedIds([])}
                >
                  {t("exams.seating.clear")}
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {shownStudents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {!examId
                ? t("exams.seating.emptyNoExam")
                : students.length === 0
                  ? t("exams.seating.emptyNoStudents")
                  : t("exams.seating.emptyNoMatch")}
            </p>
          ) : (
            <div className="max-h-96 space-y-1.5 overflow-y-auto pe-1">
              {shownStudents.map((student) => {
                const checked = checkedIds.includes(student.id);
                return (
                  <label
                    key={student.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="size-4 rounded border"
                      checked={checked}
                      onChange={(event) =>
                        setCheckedIds((current) =>
                          event.target.checked
                            ? [...current, student.id]
                            : current.filter((id) => id !== student.id),
                        )
                      }
                      aria-label={t("exams.seating.studentAria", { student: studentFullName(student), room: hall.name })}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {studentFullName(student)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {student.roleNumber ?? "—"}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {formError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {formError}
            </p>
          ) : null}
          {savedNotice ? (
            <p
              role="status"
              className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
            >
              {savedNotice}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t("exams.seating.selectedOf", { selected: checkedIds.length, total: roster.length })}
              {checkedIds.length > hall.capacity ? (
                <span className="text-amber-600">{t("exams.seating.exceeds")}</span>
              ) : null}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="button" onClick={() => void handleSave()} disabled={saving || !examId}>
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden /> {t("exams.seating.saving")}
                </>
              ) : (
                t("exams.seating.save")
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
