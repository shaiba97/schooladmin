"use client";

import * as React from "react";
import { BookOpen, ChevronRight, Phone } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DocumentViewer } from "@/components/students/document-viewer";
import { TeacherAvatar } from "@/components/teachers/teacher-avatar";
import type { ApiDepartment, ApiTeacher, ApiTeacherCredential } from "@/lib/api/types";
import {
  deptName,
  fullName,
  profileImageDocument,
} from "@/lib/api/teachers";
import { formatAcademicDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

/**
 * Read-only mirror of the Academic Affairs teacher profile: header card,
 * Personal/Academic information, Identification grid and Teaching
 * Assignments — no edit/status controls anywhere.
 */

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p>
      <span className="text-muted-foreground">{label}:</span> {children}
    </p>
  );
}

function statusBadge(teacher: ApiTeacher) {
  return <Badge variant={teacher.status === "ACTIVE" ? "success" : "muted"}>{teacher.status}</Badge>;
}

function CredentialCard({ credential }: { credential: ApiTeacherCredential }) {
  const { t } = useI18n();
  const sourceOf = (value: ApiTeacherCredential) =>
    value.source === "TEACHER" ? t("teachers.sourceTeacher") : t("teachers.sourceAcademic");
  const sourceLabel = (source: string): MessageKey =>
    source === "TEACHER" ? "teachers.sourceTeacherDescription" : "teachers.sourceAcademicDescription";
  return (
    <Card className="flex flex-col">
      <CardHeader className="gap-1 pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm leading-snug"><bdi>{credential.title}</bdi></CardTitle>
          <Badge variant={credential.source === "TEACHER" ? "info" : "muted"} className="shrink-0">
            {sourceOf(credential)}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">{t(sourceLabel(credential.source))}</p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <DocumentViewer document={credential} className="flex-1" />
      </CardContent>
    </Card>
  );
}

export function TeacherProfileClient({
  teacher,
  departments = [],
  departmentsError = "",
}: {
  teacher: ApiTeacher;
  departments?: ApiDepartment[];
  departmentsError?: string;
}) {
  const { t } = useI18n();
  const fullNameText = fullName(teacher);
  const profileImage = profileImageDocument(teacher);
  const credentials = teacher.credentials ?? [];
  const classSubjects = teacher.classSubjects ?? [];
  const classTeacherFor = teacher.classTeacherFor ?? [];

  return (
    <div className="space-y-4">
      {departmentsError ? (
        <p role="note" className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">{t("teachers.departmentsWarning")} {departmentsError}</p>
      ) : null}

      <Card>
        <CardContent className="p-6">
          <nav className="flex items-center gap-1.5 mb-5 text-sm text-muted-foreground" aria-label={t("teachers.breadcrumb")}>
            <Link href="/academic/teachers" className="hover:text-foreground">{t("teachers.back")}</Link>
            <ChevronRight size={14} className="rtl:-scale-x-100" aria-hidden />
            <span className="text-foreground font-medium truncate"><bdi>{fullNameText}</bdi></span>
          </nav>
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <TeacherAvatar teacher={teacher} photoObjectKey={profileImage?.objectKey} size="lg" />
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-semibold tracking-tight truncate"><bdi>{fullNameText}</bdi></h1>
              <p className="text-sm text-muted-foreground mt-1 flex flex-wrap gap-2 items-center">
                <Badge variant="outline"><bdi>{deptName(teacher, departments)}</bdi></Badge>
                {teacher.user?.phone ? <span className="inline-flex items-center gap-1"><Phone size={12} aria-hidden /><bdi dir="ltr" className="tabular-nums">{teacher.user.phone}</bdi></span> : null}
                {statusBadge(teacher)}
                {teacher.gender ? <Badge variant="secondary">{teacher.gender}</Badge> : null}
              </p>
              <p className="text-xs text-muted-foreground mt-1"><bdi>{t("teachers.employeeLabel", { number: teacher.employeeNumber || "—" })}</bdi> · <bdi dir="ltr">{teacher.status}</bdi></p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">{t("teachers.personalInfo")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Info label={t("teachers.fullName")}><bdi>{fullNameText}</bdi></Info>
            <Info label={t("students.gender")}>{teacher.gender || "—"}</Info>
            <Info label={t("teachers.colDateOfBirth")}><bdi dir="ltr">{formatAcademicDate(teacher.dateOfBirth)}</bdi></Info>
            <Info label={t("people.colPhone")}>{teacher.user?.phone ? <bdi dir="ltr" className="font-mono text-xs tabular-nums">{teacher.user.phone}</bdi> : "—"}</Info>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">{t("teachers.academicInfo")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Info label={t("teachers.department")}><bdi>{deptName(teacher, departments)}</bdi></Info>
            <Info label={t("teachers.employeeNo")}>{teacher.employeeNumber ? <bdi dir="ltr" className="font-mono text-xs tabular-nums">{teacher.employeeNumber}</bdi> : "—"}</Info>
            <Info label={t("people.colStatus")}>{statusBadge(teacher)}</Info>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">{t("teachers.identification")}</CardTitle>
            <CardDescription>
              {t("teachers.identificationDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {credentials.length === 0 ? (
              <div role="status" className="rounded-lg border border-dashed p-6 text-center">
                <p className="text-sm font-medium">{t("teachers.noDocuments")}</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                  {t("teachers.noDocumentsDescription")}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {credentials.map((credential) => (
                  <CredentialCard key={credential.id} credential={credential} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm">{t("teachers.assignments")}</CardTitle></CardHeader>
        <CardContent>
          {classSubjects.length === 0 && classTeacherFor.length === 0 ? (
            <EmptyState
              title={t("teachers.noAssignments")}
              description={t("teachers.noAssignmentsDescription")}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{t("teachers.subjectsCount", { count: classSubjects.length })}</Badge>
                <Badge variant="outline">{t("teachers.classTeacherRolesCount", { count: classTeacherFor.length })}</Badge>
              </div>
              {classSubjects.length > 0 ? (
                <div className="space-y-2">
                  {classSubjects.map((assignment) => (
                    <div key={assignment.id} className="flex items-center gap-3 rounded-lg border p-3">
                      <span className="inline-flex size-10 items-center justify-center rounded-lg border bg-muted shrink-0">
                        <BookOpen size={16} aria-hidden className="text-muted-foreground" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate"><bdi>{assignment.subject?.name ?? t("teachers.subjectFallback")}</bdi></p>
                        <p className="text-xs text-muted-foreground truncate">
                          <bdi>{assignment.schoolClass?.className ?? t("teachers.classFallback")}</bdi>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {classTeacherFor.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {classTeacherFor.map((schoolClass) => (
                    <Badge key={schoolClass.id} variant="secondary"><bdi>{t("teachers.classTeacherBadge", { className: schoolClass.className })}</bdi></Badge>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
