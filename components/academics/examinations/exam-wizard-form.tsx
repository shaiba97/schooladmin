"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2, Paperclip, Upload, UserRound, X } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EDUCATION_LEVELS,
  INTERMEDIATE_GRADES,
  SECONDARY_GRADES,
  needsTrackFor,
  useLevelGradeTrack,
  type EducationLevel,
} from "@/components/academics/use-level-grade-track";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

const GRADE_KEYS: Record<string, MessageKey> = {
  FIRST: "exams.grade1",
  SECOND: "exams.grade2",
  THIRD: "exams.grade3",
  SIXTH: "exams.grade6",
  SEVENTH: "exams.grade7",
  EIGHTH: "exams.grade8",
  NINTH: "exams.grade9",
};
import { assignExamRoom, createExam } from "@/lib/api/exams";
import { listClassSubjects } from "@/lib/api/subjects";
import { deleteStagedFile, uploadExamSample } from "@/lib/api/storage";
import { academicErrorMessage } from "@/lib/format";
import type {
  ApiAcademicYear,
  ApiClassSubject,
  ApiExamType,
  ApiHall,
  ApiSchoolClass,
} from "@/lib/api/types";

type StagedSample = { objectKey: string; originalName: string; size: number };

type SubjectSelection = {
  cs: ApiClassSubject;
  maxMarks: string;
  passMarks: string;
};

function teacherName(cs: ApiClassSubject): string {
  const user = cs.teacher?.user;
  if (!user) return "";
  return [user.firstName, user.lastName].filter(Boolean).join(" ");
}

function roomClassOf(hallName: string): string {
  return hallName.replace(/ Room \d+$/, "");
}

/**
 * Exam Wizard. One form creates the whole assessment: identity, target
 * classes, subject papers (with per-paper sample uploads) and the rooms that
 * seat candidates. Submission fans out one Exam row per selected class and
 * seats each room from that class's roster.
 */
export function ExamWizardForm({
  years,
  classes,
  examTypes,
  halls,
}: {
  years: ApiAcademicYear[];
  classes: ApiSchoolClass[];
  examTypes: ApiExamType[];
  halls: ApiHall[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const cascade = useLevelGradeTrack();

  const currentYear = React.useMemo(
    () => years.find((year) => year.isCurrent) ?? years[0] ?? null,
    [years],
  );

  const [name, setName] = React.useState("");
  const [examTypeId, setExamTypeId] = React.useState("none");
  const [examDate, setExamDate] = React.useState("");

  const [selectedClassIds, setSelectedClassIds] = React.useState<string[]>([]);
  const [subjectsByClass, setSubjectsByClass] = React.useState<Record<string, ApiClassSubject[]>>({});
  const [subjects, setSubjects] = React.useState<SubjectSelection[]>([]);
  const [selectedRoomIds, setSelectedRoomIds] = React.useState<string[]>([]);

  const [previewFiles, setPreviewFiles] = React.useState<Record<string, File | null>>({});
  const [previewStaged, setPreviewStaged] = React.useState<Record<string, StagedSample>>({});
  const [previewBusy, setPreviewBusy] = React.useState<Record<string, boolean>>({});
  const [previewError, setPreviewError] = React.useState<Record<string, string>>({});

  const [subjectsLoading, setSubjectsLoading] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [formError, setFormError] = React.useState("");

  const availableClasses = React.useMemo(
    () =>
      classes.filter(
        (schoolClass) =>
          schoolClass.educationLevel === cascade.educationLevel &&
          schoolClass.grade === cascade.grade &&
          (cascade.needsTrack ? schoolClass.track === cascade.track : true),
      ),
    [classes, cascade.educationLevel, cascade.grade, cascade.needsTrack, cascade.track],
  );

  const selectedClasses = React.useMemo(
    () => availableClasses.filter((schoolClass) => selectedClassIds.includes(schoolClass.id)),
    [availableClasses, selectedClassIds],
  );

  // Class is optional: leaving every class unchecked means "the whole grade".
  // Every class under the level/grade/track slice joins with its own marks book.
  const effectiveClasses = React.useMemo(
    () => (selectedClasses.length > 0 ? selectedClasses : availableClasses),
    [selectedClasses, availableClasses],
  );
  const gradeWide = selectedClasses.length === 0 && availableClasses.length > 0;

  // Drop selections that fell out of the level/grade/track slice.
  React.useEffect(() => {
    setSelectedClassIds((current) => {
      const allowed = new Set(availableClasses.map((schoolClass) => schoolClass.id));
      const next = current.filter((id) => allowed.has(id));
      return next.length === current.length ? current : next;
    });
  }, [availableClasses]);

  React.useEffect(() => {
    if (effectiveClasses.length === 0) {
      setSubjectsByClass({});
      setSubjects([]);
      return;
    }
    let cancelled = false;
    setSubjectsLoading(true);
    Promise.all(
      effectiveClasses.map((schoolClass) =>
        listClassSubjects(schoolClass.id).catch(() => [] as ApiClassSubject[]),
      ),
    )
      .then((lists) => {
        if (cancelled) return;
        const groups: Record<string, ApiClassSubject[]> = {};
        effectiveClasses.forEach((schoolClass, index) => {
          groups[schoolClass.id] = lists[index].filter((cs) => cs.subject);
        });
        setSubjectsByClass(groups);
        // Default every available paper to selected with a 100/50 split, while
        // preserving edits already made for papers that remain available.
        setSubjects((current) => {
          const byId = new Map(current.map((entry) => [entry.cs.id, entry]));
          const next: SubjectSelection[] = [];
          for (const list of Object.values(groups)) {
            for (const cs of list) {
              next.push(byId.get(cs.id) ?? { cs, maxMarks: "100", passMarks: "50" });
            }
          }
          return next;
        });
      })
      .catch((cause) => setFormError(academicErrorMessage(cause, t("exams.wizard.errLoadSubjects"))))
      .finally(() => {
        if (!cancelled) setSubjectsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveClasses, t]);

  const roomsForSelection = React.useMemo(() => {
    if (effectiveClasses.length === 0) return [];
    const names = new Set(effectiveClasses.map((schoolClass) => schoolClass.className));
    return halls.filter((hall) => names.has(roomClassOf(hall.name)));
  }, [halls, effectiveClasses]);

  // Drop room selections that no longer serve a selected class.
  React.useEffect(() => {
    setSelectedRoomIds((current) => {
      const allowed = new Set(roomsForSelection.map((hall) => hall.id));
      const next = current.filter((id) => allowed.has(id));
      return next.length === current.length ? current : next;
    });
  }, [roomsForSelection]);

  function toggleClass(classId: string, checked: boolean) {
    setSelectedClassIds((current) =>
      checked ? [...new Set([...current, classId])] : current.filter((id) => id !== classId),
    );
  }

  function toggleSubject(cs: ApiClassSubject, checked: boolean) {
    setSubjects((current) => {
      if (checked) {
        if (current.some((entry) => entry.cs.id === cs.id)) return current;
        return [...current, { cs, maxMarks: "100", passMarks: "50" }];
      }
      clearSubjectPreview(cs.id);
      return current.filter((entry) => entry.cs.id !== cs.id);
    });
  }

  function toggleClassSubjects(classId: string, checked: boolean) {
    const list = subjectsByClass[classId] ?? [];
    if (!checked) {
      for (const cs of list) clearSubjectPreview(cs.id);
      setSubjects((current) => current.filter((entry) => entry.cs.classId !== classId));
      return;
    }
    setSubjects((current) => {
      const keep = current.filter((entry) => entry.cs.classId !== classId);
      const existing = new Map(
        current.filter((entry) => entry.cs.classId === classId).map((entry) => [entry.cs.id, entry]),
      );
      return [...keep, ...list.map((cs) => existing.get(cs.id) ?? { cs, maxMarks: "100", passMarks: "50" })];
    });
  }

  function updateSubject(csId: string, patch: Partial<Pick<SubjectSelection, "maxMarks" | "passMarks">>) {
    setSubjects((current) =>
      current.map((entry) => (entry.cs.id === csId ? { ...entry, ...patch } : entry)),
    );
  }

  function toggleRoom(roomId: string, checked: boolean) {
    setSelectedRoomIds((current) =>
      checked ? [...new Set([...current, roomId])] : current.filter((id) => id !== roomId),
    );
  }

  async function attachSubjectPreview(cs: ApiClassSubject, file: File) {
    setPreviewFiles((current) => ({ ...current, [cs.id]: file }));
    setPreviewError((current) => ({ ...current, [cs.id]: "" }));
    setPreviewBusy((current) => ({ ...current, [cs.id]: true }));
    try {
      const previous = previewStaged[cs.id];
      if (previous) void deleteStagedFile(previous.objectKey).catch(() => undefined);
      const staged = await uploadExamSample({ file, draftId: crypto.randomUUID() });
      setPreviewStaged((current) => ({ ...current, [cs.id]: staged }));
    } catch (cause) {
      setPreviewFiles((current) => ({ ...current, [cs.id]: null }));
      setPreviewError((current) => ({
        ...current,
        [cs.id]: academicErrorMessage(cause, t("exams.wizard.errUpload")),
      }));
    } finally {
      setPreviewBusy((current) => ({ ...current, [cs.id]: false }));
    }
  }

  function clearSubjectPreview(csId: string) {
    const staged = previewStaged[csId];
    if (staged) void deleteStagedFile(staged.objectKey).catch(() => undefined);
    setPreviewFiles((current) => ({ ...current, [csId]: null }));
    setPreviewStaged((current) => {
      const next = { ...current };
      delete next[csId];
      return next;
    });
    setPreviewError((current) => ({ ...current, [csId]: "" }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const level = cascade.educationLevel;
    if (level === "SECONDARY") {
      if (!(SECONDARY_GRADES as readonly string[]).includes(cascade.grade)) {
        setFormError(t("exams.wizard.errGradeSecondary"));
        return;
      }
      if (needsTrackFor(level, cascade.grade) && !cascade.track) {
        setFormError(t("exams.wizard.errTrackRequired"));
        return;
      }
      if (!needsTrackFor(level, cascade.grade) && cascade.track) {
        setFormError(t("exams.wizard.errTrackUnexpected"));
        return;
      }
    } else {
      if (!(INTERMEDIATE_GRADES as readonly string[]).includes(cascade.grade)) {
        setFormError(t("exams.wizard.errGradeIntermediate"));
        return;
      }
      if (cascade.track) {
        setFormError(t("exams.wizard.errTrackIntermediate"));
        return;
      }
    }
    if (!name.trim()) {
      setFormError(t("exams.wizard.errName"));
      return;
    }
    if (!currentYear) {
      setFormError(t("exams.wizard.errNoYear"));
      return;
    }
    if (availableClasses.length === 0) {
      setFormError(t("exams.wizard.errNoClasses"));
      return;
    }
    if (subjects.length === 0) {
      setFormError(t("exams.wizard.errNoSubjects"));
      return;
    }
    for (const entry of subjects) {
      const max = Number(entry.maxMarks);
      const pass = entry.passMarks.trim() === "" ? null : Number(entry.passMarks);
      const subjectName = entry.cs.subject?.name ?? t("exams.subject");
      if (!Number.isFinite(max) || max <= 0) {
        setFormError(t("exams.wizard.errMaxPositive", { subject: subjectName }));
        return;
      }
      if (pass != null && (!Number.isFinite(pass) || pass < 0)) {
        setFormError(t("exams.wizard.errPassNumber", { subject: subjectName }));
        return;
      }
      if (pass != null && pass > max) {
        setFormError(t("exams.wizard.errPassMax", { subject: subjectName }));
        return;
      }
    }

    setPending(true);
    setFormError("");
    try {
      const created = await createExam({
        academicYearId: currentYear.id,
        name: name.trim(),
        ...(examTypeId !== "none" ? { examTypeId } : {}),
        ...(examDate ? { startsOn: examDate, endsOn: examDate } : {}),
        classIds: effectiveClasses.map((schoolClass) => schoolClass.id),
        subjects: subjects.map((entry) => ({
          classSubjectId: entry.cs.id,
          maxMarks: Number(entry.maxMarks),
          ...(entry.passMarks.trim() !== "" ? { passingMarks: Number(entry.passMarks) } : {}),
          ...(previewStaged[entry.cs.id] ? { sample: previewStaged[entry.cs.id] } : {}),
        })),
      });

      const rows = Array.isArray(created) ? created : [created];
      const classNameById = new Map(
        effectiveClasses.map((schoolClass) => [schoolClass.id, schoolClass.className]),
      );
      const examIdByClassName = new Map<string, string>();
      for (const row of rows) {
        const classId = (row.examSubjects ?? [])
          .map((subject) => subject.classSubject?.classId)
          .find((id): id is string => Boolean(id));
        const className = classId ? classNameById.get(classId) : undefined;
        if (className) examIdByClassName.set(className, row.id);
      }

      for (const hallId of selectedRoomIds) {
        const hall = halls.find((entry) => entry.id === hallId);
        if (!hall) continue;
        const target =
          examIdByClassName.get(roomClassOf(hall.name)) ?? rows[0]?.id;
        if (target) await assignExamRoom(target, { hallId }).catch(() => undefined);
      }

      router.push(rows[0] ? `/school/admin/exams/${rows[0].id}` : "/school/admin/exams");
    } catch (cause) {
      setFormError(academicErrorMessage(cause, t("exams.wizard.errCreate")));
      setPending(false);
    }
  }

  const anyPreviewBusy = Object.values(previewBusy).some(Boolean);
  const submitting = pending || anyPreviewBusy;
  const allPapersSelected =
    subjects.length > 0 &&
    Object.values(subjectsByClass).flat().every((cs) => subjects.some((entry) => entry.cs.id === cs.id));

  return (
    <form className="space-y-5 pb-10" onSubmit={(event) => void handleSubmit(event)}>
      <div>
        <Link
          href="/school/admin/exams"
          className="-ms-2 mb-1 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={14} aria-hidden className="rtl:-scale-x-100" /> {t("exams.wizard.back")}
        </Link>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t("exams.wizard.eyebrow")}
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">{t("exams.wizard.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("exams.wizard.subtitle")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("exams.wizard.detailsTitle")}</CardTitle>
          <CardDescription>{t("exams.wizard.detailsDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="exam-name">{t("exams.wizard.nameLabel")}</Label>
            <Input
              id="exam-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("exams.wizard.namePlaceholder")}
              required
            />
          </div>
          <div className="space-y-2">
            <Label>{t("exams.wizard.typeLabel")}</Label>
            <Select value={examTypeId} onValueChange={setExamTypeId}>
              <SelectTrigger aria-label={t("exams.wizard.typeLabel")}>
                <SelectValue placeholder={t("exams.wizard.noType")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("exams.wizard.noType")}</SelectItem>
                {examTypes.map((examType) => (
                  <SelectItem key={examType.id} value={examType.id}>
                    {examType.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="exam-date">{t("exams.wizard.dateLabel")}</Label>
            <Input
              id="exam-date"
              type="date"
              value={examDate}
              onChange={(event) => setExamDate(event.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("exams.wizard.targetTitle")}</CardTitle>
          <CardDescription>
            {t("exams.wizard.targetDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>{t("exams.wizard.levelLabel")}</Label>
              <Select
                value={cascade.educationLevel}
                onValueChange={(value) => cascade.setEducationLevel(value as EducationLevel)}
              >
                <SelectTrigger aria-label={t("exams.wizard.levelLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EDUCATION_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level === "SECONDARY" ? t("exams.lvlSecondary") : t("exams.lvlIntermediate")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("exams.wizard.gradeLabel")}</Label>
              <Select value={cascade.grade} onValueChange={cascade.setGrade}>
                <SelectTrigger aria-label={t("exams.wizard.gradeLabel")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {cascade.grades.map((grade) => (
                    <SelectItem key={grade} value={grade}>
                      {GRADE_KEYS[grade] ? t(GRADE_KEYS[grade]) : grade}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {cascade.needsTrack ? (
              <div className="space-y-2">
                <Label>{t("exams.wizard.trackLabel")}</Label>
                <Select value={cascade.track ?? ""} onValueChange={cascade.setTrack}>
                  <SelectTrigger aria-label={t("exams.wizard.trackLabel")}>
                    <SelectValue placeholder={t("exams.wizard.trackPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ART">{t("exams.trkArt")}</SelectItem>
                    <SelectItem value="SCIENCE">{t("exams.trkScience")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>{t("exams.wizard.classesLabel")}</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setSelectedClassIds(
                    selectedClassIds.length === availableClasses.length
                      ? []
                      : availableClasses.map((schoolClass) => schoolClass.id),
                  )
                }
                disabled={availableClasses.length === 0}
              >
                {selectedClassIds.length === availableClasses.length ? t("exams.wizard.clearAll") : t("common.selectAll")}
              </Button>
            </div>
            {availableClasses.length === 0 ? (
              <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                {t("exams.wizard.noClasses")}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {availableClasses.map((schoolClass) => {
                  const checked = selectedClassIds.includes(schoolClass.id);
                  return (
                    <label
                      key={schoolClass.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
                        checked ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="size-4 rounded border"
                        checked={checked}
                        onChange={(event) => toggleClass(schoolClass.id, event.target.checked)}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {schoolClass.className}
                      </span>
                      <Badge variant="outline">
                        {t("exams.wizard.studentsCount", { count: schoolClass.counts?.students ?? 0 })}
                      </Badge>
                    </label>
                  );
                })}
              </div>
            )}
            {gradeWide ? (
              <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                {t("exams.wizard.gradeWideA")}<span className="font-medium text-foreground">{t("exams.wizard.gradeWideBold")}</span>{t("exams.wizard.gradeWideB", { count: availableClasses.length })}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-sm">{t("exams.wizard.papersTitle")}</CardTitle>
              <CardDescription>
                {t("exams.wizard.papersDesc")}
              </CardDescription>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="size-4 rounded border"
                checked={allPapersSelected}
                onChange={(event) =>
                  event.target.checked
                    ? setSubjects(
                        Object.values(subjectsByClass)
                          .flat()
                          .map((cs) => ({ cs, maxMarks: "100", passMarks: "50" })),
                      )
                    : setSubjects([])
                }
                disabled={Object.values(subjectsByClass).flat().length === 0}
              />
              {t("common.selectAll")}
            </label>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {effectiveClasses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("exams.wizard.papersEmpty")}</p>
          ) : subjectsLoading ? (
            <div className="space-y-2" aria-busy="true">
              <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
              <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            </div>
          ) : (
            effectiveClasses.map((schoolClass) => {
              const list = subjectsByClass[schoolClass.id] ?? [];
              if (list.length === 0) return null;
              const sectionSelected = list.every((cs) => subjects.some((entry) => entry.cs.id === cs.id));
              return (
                <section key={schoolClass.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5">
                    <h3 className="flex flex-wrap items-baseline gap-2 text-sm font-semibold">
                      {schoolClass.className}
                      <span className="text-xs font-normal text-muted-foreground">
                        {t("exams.wizard.selectedCount", {
                          selected: list.filter((cs) => subjects.some((entry) => entry.cs.id === cs.id)).length,
                          total: list.length,
                        })}
                      </span>
                    </h3>
                    <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <input
                        type="checkbox"
                        className="size-3.5 rounded border"
                        checked={sectionSelected}
                        onChange={(event) => toggleClassSubjects(schoolClass.id, event.target.checked)}
                      />
                      {t("exams.wizard.selectAllClass")}
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {list.map((cs) => {
                      const selected = subjects.find((entry) => entry.cs.id === cs.id);
                      return (
                        <div
                          key={cs.id}
                          className={`rounded-lg border p-2.5 ${
                            selected ? "border-primary bg-primary/5" : ""
                          }`}
                        >
                          <label className="flex min-h-9 items-start gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              className="mt-0.5 size-4 shrink-0 rounded border"
                              checked={Boolean(selected)}
                              onChange={(event) => toggleSubject(cs, event.target.checked)}
                              aria-label={cs.subject?.name ?? t("exams.subject")}
                            />
                            <span className="min-w-0 text-[13px] leading-snug">
                              {cs.subject?.name ?? cs.subjectId}
                            </span>
                          </label>
                          <p className="ms-6 mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                            <UserRound size={11} aria-hidden />
                            {teacherName(cs) || t("exams.wizard.noTeacher")}
                          </p>
                          {selected ? (
                            <div className="mt-2 space-y-2">
                              <div className="grid grid-cols-2 gap-1.5">
                                <div>
                                  <label
                                    htmlFor={`max-${cs.id}`}
                                    className="mb-0.5 block text-[10px] font-medium text-muted-foreground"
                                  >
                                    {t("exams.wizard.max")}
                                  </label>
                                  <Input
                                    id={`max-${cs.id}`}
                                    inputMode="numeric"
                                    value={selected.maxMarks}
                                    onChange={(event) =>
                                      updateSubject(cs.id, { maxMarks: event.target.value })
                                    }
                                    className="h-7 px-2 text-xs"
                                    aria-label={t("exams.wizard.maxAria", { subject: cs.subject?.name ?? t("exams.subject") })}
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`pass-${cs.id}`}
                                    className="mb-0.5 block text-[10px] font-medium text-muted-foreground"
                                  >
                                    {t("exams.wizard.pass")}
                                  </label>
                                  <Input
                                    id={`pass-${cs.id}`}
                                    inputMode="numeric"
                                    value={selected.passMarks}
                                    onChange={(event) =>
                                      updateSubject(cs.id, { passMarks: event.target.value })
                                    }
                                    className="h-7 px-2 text-xs"
                                    aria-label={t("exams.wizard.passAria", { subject: cs.subject?.name ?? t("exams.subject") })}
                                  />
                                </div>
                              </div>
                              <div className="border-t pt-1.5">
                                {previewBusy[cs.id] ? (
                                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <Loader2 size={11} className="animate-spin" aria-hidden /> {t("exams.wizard.uploading")}
                                  </p>
                                ) : previewFiles[cs.id] ? (
                                  <p className="flex min-w-0 items-center gap-1 text-[11px]">
                                    <Paperclip size={11} className="shrink-0 text-muted-foreground" aria-hidden />
                                    <span className="min-w-0 truncate">{previewFiles[cs.id]!.name}</span>
                                    <button
                                      type="button"
                                      className="ms-auto shrink-0 text-muted-foreground hover:text-destructive"
                                      onClick={() => clearSubjectPreview(cs.id)}
                                      aria-label={t("exams.wizard.removeSampleAria", { subject: cs.subject?.name ?? t("exams.subject") })}
                                    >
                                      <X size={11} aria-hidden />
                                    </button>
                                  </p>
                                ) : (
                                  <>
                                    <label
                                      htmlFor={`preview-${cs.id}`}
                                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium hover:bg-muted/50"
                                    >
                                      <Upload size={11} aria-hidden /> {t("exams.wizard.samplePaper")}
                                    </label>
                                    <input
                                      id={`preview-${cs.id}`}
                                      type="file"
                                      accept="application/pdf,image/*"
                                      className="sr-only"
                                      onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        event.target.value = "";
                                        if (file) void attachSubjectPreview(cs, file);
                                      }}
                                    />
                                  </>
                                )}
                                {previewError[cs.id] ? (
                                  <p role="alert" className="mt-1 text-[10px] text-destructive">
                                    {previewError[cs.id]}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("exams.wizard.roomsTitle")}</CardTitle>
          <CardDescription>
            {t("exams.wizard.roomsDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {roomsForSelection.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("exams.wizard.noRooms")}
              <Link href="/school/admin/exams/rooms" className="font-medium underline">
                {t("exams.wizard.createRoomsLink")}
              </Link>
              .
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {roomsForSelection.map((room) => {
                const checked = selectedRoomIds.includes(room.id);
                return (
                  <label
                    key={room.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm ${
                      checked ? "border-primary bg-primary/5" : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="size-4 rounded border"
                      checked={checked}
                      onChange={(event) => toggleRoom(room.id, event.target.checked)}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">{room.name}</span>
                    <Badge variant="outline">{t("exams.wizard.seats", { count: room.capacity })}</Badge>
                  </label>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {formError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {t("exams.wizard.summary", {
            classes: effectiveClasses.length,
            papers: subjects.length,
            rooms: selectedRoomIds.length,
          })}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/school/admin/exams")}
            disabled={submitting}
          >
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={submitting}>
            {pending ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden /> {t("exams.wizard.creating")}
              </>
            ) : (
              <>
                <Check size={14} aria-hidden /> {t("exams.wizard.create")}
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
