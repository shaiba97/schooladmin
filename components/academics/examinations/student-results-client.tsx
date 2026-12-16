"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  GraduationCap,
  Minus,
  Phone,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getStudent,
  listStudentAttendanceRecords,
  listStudentResults,
} from "@/lib/api/students";
import { currentClassLabel, studentFullName } from "@/lib/api/mappers";
import { academicErrorMessage, formatAcademicDate } from "@/lib/format";
import type { ApiStudent, ApiStudentAttendanceRecord, ApiStudentResult } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

function toNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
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

function levelLabel(level: string | null | undefined, t: Translator): string {
  if (!level) return "—";
  return level === "SECONDARY"
    ? t("exams.lvlSecondary")
    : level === "INTERMEDIATE"
      ? t("exams.lvlIntermediate")
      : level;
}

function gradeLabel(grade: number | null | undefined, t: Translator): string {
  if (grade == null) return "—";
  return GRADE_KEYS[grade] ? t(GRADE_KEYS[grade]) : t("exams.gradeValue", { grade });
}

type ScorePoint = {
  label: string;
  subject: string;
  assessment: string;
  percent: number;
  createdOn: string;
};

type Trend =
  | { labelKey: MessageKey; variant: "success" | "warning" | "destructive"; delta: number }
  | null;

function computeTrend(points: ScorePoint[]): Trend {
  if (points.length < 2) return null;
  const recentCount = Math.min(3, Math.max(1, Math.ceil(points.length / 2)));
  const recent = points.slice(-recentCount);
  const earlier = points.slice(0, -recentCount);
  if (earlier.length === 0) return null;
  const mean = (rows: ScorePoint[]) =>
    rows.reduce((sum, row) => sum + row.percent, 0) / rows.length;
  const delta = Math.round((mean(recent) - mean(earlier)) * 10) / 10;
  if (delta >= 5) return { labelKey: "exams.sr.trendImproving", variant: "success", delta };
  if (delta <= -5) return { labelKey: "exams.sr.trendDown", variant: "destructive", delta };
  return { labelKey: "exams.sr.trendStable", variant: "warning", delta };
}

/**
 * Student performance report reached from the Results Wizard. Surfaces the
 * personal details, a trend verdict, two charts and the full historical
 * results table so regressions are visible at a glance.
 */
export function StudentResultsClient({ studentId }: { studentId: string }) {
  const { t } = useI18n();
  const [student, setStudent] = React.useState<ApiStudent | null>(null);
  const [results, setResults] = React.useState<ApiStudentResult[]>([]);
  const [attendance, setAttendance] = React.useState<ApiStudentAttendanceRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.allSettled([
      getStudent(studentId),
      listStudentResults(studentId),
      listStudentAttendanceRecords(studentId),
    ])
      .then(([studentResult, resultsResult, attendanceResult]) => {
        if (cancelled) return;
        if (studentResult.status === "rejected") {
          setError(academicErrorMessage(studentResult.reason, t("exams.sr.errLoad")));
        } else {
          setStudent(studentResult.value);
        }
        setResults(resultsResult.status === "fulfilled" ? resultsResult.value : []);
        setAttendance(attendanceResult.status === "fulfilled" ? attendanceResult.value : []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, t]);

  const scorePoints = React.useMemo<ScorePoint[]>(() => {
    const points: ScorePoint[] = [];
    for (const result of results) {
      const marks = toNumber(result.marks);
      const max = toNumber(result.examSubject?.maxMarks);
      if (marks == null || max == null || max <= 0) continue;
      points.push({
        label:
          (result.examSubject?.classSubject?.subject?.name ?? "—") +
          (result.examSubject?.exam?.name ? ` · ${result.examSubject.exam.name}` : ""),
        subject: result.examSubject?.classSubject?.subject?.name ?? "—",
        assessment: result.examSubject?.exam?.name ?? "—",
        percent: Math.round((marks / max) * 1000) / 10,
        createdOn: result.createdAt ?? "",
      });
    }
    points.sort(
      (a, b) => new Date(a.createdOn).getTime() - new Date(b.createdOn).getTime(),
    );
    return points;
  }, [results]);

  const trend = React.useMemo(() => computeTrend(scorePoints), [scorePoints]);

  const subjectAverages = React.useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const point of scorePoints) {
      const list = groups.get(point.subject) ?? [];
      list.push(point.percent);
      groups.set(point.subject, list);
    }
    return [...groups.entries()]
      .map(([subject, values]) => ({
        subject,
        average:
          Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10,
      }))
      .sort((a, b) => b.average - a.average);
  }, [scorePoints]);

  const metrics = React.useMemo(() => {
    const numbers = scorePoints.map((point) => point.percent);
    const average = numbers.length
      ? Math.round((numbers.reduce((sum, value) => sum + value, 0) / numbers.length) * 10) / 10
      : null;
    const highest = numbers.length ? Math.max(...numbers) : null;
    const lowest = numbers.length ? Math.min(...numbers) : null;
    const attendanceRate = (() => {
      if (attendance.length === 0) return null;
      const present = attendance.filter((row) => row.status?.toUpperCase() === "PRESENT").length;
      return Math.round((present / attendance.length) * 1000) / 10;
    })();
    return { average, highest, lowest, attendanceRate, entries: numbers.length };
  }, [scorePoints, attendance]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (error || !student) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
      >
        <p className="font-medium">{t("exams.sr.notFound")}</p>
        <p className="mt-1 text-destructive/80">
          {error || t("exams.sr.errNotFound")}
        </p>
        <Link
          href="/school/admin/exams/results"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        >
          <ArrowLeft size={14} aria-hidden className="rtl:-scale-x-100" /> {t("exams.sr.backToResults")}
        </Link>
      </div>
    );
  }

  const guardian = student.guardians?.find((entry) => entry.isPrimary) ?? student.guardians?.[0];

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/school/admin/exams/results"
          className="-ms-2 mb-1 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={14} aria-hidden className="rtl:-scale-x-100" /> {t("exams.sr.results")}
        </Link>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t("exams.sr.eyebrow")}
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight"><bdi>{studentFullName(student)}</bdi></h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("exams.sr.subtitle")}
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4 text-sm">
          <Badge variant="secondary">{levelLabel(student.educationLevel, t)}</Badge>
          <Badge variant="outline">{gradeLabel(student.grade, t)}</Badge>
          <div className="flex items-center gap-2">
            <GraduationCap size={16} className="text-muted-foreground" aria-hidden />
            <span className="font-medium">{currentClassLabel(student)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">{t("exams.sr.rollLabel")}</span>
            <span className="font-medium">{student.roleNumber}</span>
          </div>
          <div>
            <span className="text-muted-foreground">{t("exams.sr.statusLabel")}</span>
            <span className="font-medium">
              {student.status === "ACTIVE"
                ? t("status.active")
                : student.status === "INACTIVE"
                  ? t("status.inactive")
                  : student.status.replaceAll("_", " ").toLowerCase()}
            </span>
          </div>
          {guardian ? (
            <div className="flex items-center gap-1.5">
              <Phone size={14} className="text-muted-foreground" aria-hidden />
              <span className="text-muted-foreground">{t("exams.sr.guardianLabel")}</span>
              <span className="font-medium">
                {[guardian.guardian.firstName, guardian.guardian.lastName].filter(Boolean).join(" ")}
              </span>
              {guardian.guardian.phone ? (
                <span className="text-muted-foreground">· {guardian.guardian.phone}</span>
              ) : null}
            </div>
          ) : null}
          {student.admissionDate ? (
            <div className="text-muted-foreground">
              {t("exams.sr.admitted", { date: formatAcademicDate(student.admissionDate) })}
            </div>
          ) : null}
          {trend ? (
            <div className="ms-auto flex items-center gap-1.5">
              {trend.labelKey === "exams.sr.trendImproving" ? (
                <TrendingUp size={14} aria-hidden />
              ) : trend.labelKey === "exams.sr.trendDown" ? (
                <TrendingDown size={14} aria-hidden />
              ) : (
                <Minus size={14} aria-hidden />
              )}
              <Badge variant={trend.variant}>
                {t(trend.labelKey)} · {t("exams.sr.pts", { delta: trend.delta > 0 ? `+${trend.delta}` : trend.delta })}
              </Badge>
            </div>
          ) : (
            <Badge variant="outline" className="ms-auto">
              {t("exams.sr.notEnoughHistory")}
            </Badge>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={t("exams.sr.avgScore")} value={metrics.average != null ? `${metrics.average}%` : "—"} />
        <MetricCard label={t("exams.sr.highestScore")} value={metrics.highest != null ? `${metrics.highest}%` : "—"} />
        <MetricCard label={t("exams.sr.lowestScore")} value={metrics.lowest != null ? `${metrics.lowest}%` : "—"} />
        <MetricCard
          label={t("exams.sr.attendanceRate")}
          value={metrics.attendanceRate != null ? `${metrics.attendanceRate}%` : "—"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("exams.sr.progressionTitle")}</CardTitle>
            <CardDescription>{t("exams.sr.progressionDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {scorePoints.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("exams.sr.noMarked")}</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={scorePoints} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="subject"
                      tick={{ fontSize: 11 }}
                      interval={0}
                      angle={-30}
                      height={48}
                      textAnchor="end"
                    />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip
                      formatter={(value) => [`${value}%`, t("exams.sr.tooltipScore")]}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.assessment ?? ""}
                    />
                    <Line
                      type="monotone"
                      dataKey="percent"
                      stroke="#6366f1"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("exams.sr.averagesTitle")}</CardTitle>
            <CardDescription>{t("exams.sr.averagesDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {subjectAverages.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("exams.sr.noMarked")}</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectAverages} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="subject"
                      tick={{ fontSize: 11 }}
                      interval={0}
                      angle={-30}
                      height={48}
                      textAnchor="end"
                    />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip formatter={(value) => [`${value}%`, t("exams.sr.tooltipAverage")]} />
                    <Bar dataKey="average" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("exams.sr.historyTitle")}</CardTitle>
          <CardDescription>{t("exams.sr.historyDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("exams.sr.noResults")}</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pe-3 ps-3 text-start font-medium">{t("exams.sr.colYear")}</th>
                    <th className="py-2 pe-3 text-start font-medium">{t("exams.sr.colLevel")}</th>
                    <th className="py-2 pe-3 text-start font-medium">{t("exams.sr.colGrade")}</th>
                    <th className="py-2 pe-3 text-start font-medium">{t("exams.sr.colClass")}</th>
                    <th className="py-2 pe-3 text-start font-medium">{t("exams.sr.colAssessment")}</th>
                    <th className="py-2 pe-3 text-start font-medium">{t("exams.sr.colSubject")}</th>
                    <th className="py-2 pe-3 text-end font-medium">{t("exams.sr.colScore")}</th>
                    <th className="py-2 pe-3 text-end font-medium">{t("exams.sr.colPercent")}</th>
                    <th className="py-2 pe-3 text-end font-medium">{t("exams.sr.colGrade")}</th>
                    <th className="py-2 pe-3 text-start font-medium">{t("exams.sr.colRecorded")}</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => {
                    const exam = result.examSubject?.exam;
                    const schoolClass = result.examSubject?.classSubject?.schoolClass;
                    const marks = toNumber(result.marks);
                    const max = toNumber(result.examSubject?.maxMarks);
                    const percent =
                      marks != null && max != null && max > 0
                        ? Math.round((marks / max) * 1000) / 10
                        : null;
                    return (
                      <tr key={result.id} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="py-2 pe-3 ps-3 text-muted-foreground">
                          {exam?.academicYear?.name ?? "—"}
                        </td>
                        <td className="py-2 pe-3 text-muted-foreground">
                          {levelLabel(schoolClass?.educationLevel ?? student.educationLevel, t)}
                        </td>
                        <td className="py-2 pe-3 text-muted-foreground">
                          {gradeLabel(schoolClass?.grade ?? student.grade, t)}
                        </td>
                        <td className="py-2 pe-3">
                          {schoolClass?.className ?? "—"}
                        </td>
                        <td className="py-2 pe-3">{exam?.name ?? "—"}</td>
                        <td className="py-2 pe-3">
                          {result.examSubject?.classSubject?.subject?.name ?? "—"}
                        </td>
                        <td className="py-2 pe-3 text-end whitespace-nowrap tabular-nums">
                          {marks != null ? (
                            <>
                              {marks} <span className="text-muted-foreground">/ {max ?? "—"}</span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-2 pe-3 text-end tabular-nums">
                          {percent != null ? `${percent}%` : "—"}
                        </td>
                        <td className="py-2 pe-3 text-end">{result.grade ?? "—"}</td>
                        <td className="py-2 pe-3 text-muted-foreground">
                          {result.createdAt ? formatAcademicDate(result.createdAt) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent className="text-2xl font-semibold tabular-nums">{value}</CardContent>
    </Card>
  );
}
