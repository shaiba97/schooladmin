"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  DoorOpen,
  LayoutGrid,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { ApiExam, ApiExamType, ApiHall } from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";

const GRADE_KEYS: Record<number, MessageKey> = {
  1: "exams.grade1",
  2: "exams.grade2",
  3: "exams.grade3",
  6: "exams.grade6",
  7: "exams.grade7",
  8: "exams.grade8",
  9: "exams.grade9",
};

type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

function monthYearFormatter(locale: string) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-GB", {
    month: "long",
    year: "numeric",
  });
}

interface Tab {
  id: "exams" | "rooms";
  labelKey: MessageKey;
  icon: React.ElementType;
}

const TABS: Tab[] = [
  { id: "exams", labelKey: "exams.examCenter.tabs.exams", icon: ClipboardCheck },
  { id: "rooms", labelKey: "exams.examCenter.tabs.rooms", icon: DoorOpen },
];

type TabId = (typeof TABS)[number]["id"];

function safeDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function examPeriod(exam: ApiExam, t: Translator, locale: string): string {
  const formatter = monthYearFormatter(locale);
  const start = safeDate(exam.startsOn);
  const end = safeDate(exam.endsOn);
  if (!start && !end) return t("exams.examCenter.notScheduled");
  if (start && !end) return formatter.format(start);
  if (!start && end) return formatter.format(end);
  if (!start || !end) return t("exams.examCenter.notScheduled");
  const startLabel = formatter.format(start);
  const endLabel = formatter.format(end);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

function examScope(exam: ApiExam): { level: string | null; grade: number | null } {
  for (const subject of exam.examSubjects ?? []) {
    const schoolClass = subject.classSubject?.schoolClass;
    if (!schoolClass) continue;
    return { level: schoolClass.educationLevel ?? null, grade: schoolClass.grade ?? null };
  }
  return { level: null, grade: null };
}

function levelLabel(level: string | null | undefined, t: Translator): string {
  if (level === "SECONDARY") return t("exams.lvlSecondary");
  if (level === "INTERMEDIATE") return t("exams.lvlIntermediate");
  return t("exams.examCenter.allLevels");
}

function roomNumberOf(hallName: string): number | null {
  const match = hallName.match(/ Room (\d+)$/);
  const value = match ? Number(match[1]) : NaN;
  return Number.isInteger(value) ? value : null;
}

function classOfRoom(hallName: string): string {
  return hallName.replace(/ Room \d+$/, "") || hallName;
}

export function ExaminationCenterClient({
  exams,
  examTypes,
  halls,
  loadError,
}: {
  exams: ApiExam[];
  examTypes: ApiExamType[];
  halls: ApiHall[];
  loadError: string;
}) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [tab, setTab] = React.useState<TabId>("exams");
  const [query, setQuery] = React.useState("");

  const typeNames = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const type of examTypes) map.set(type.id, type.name);
    return map;
  }, [examTypes]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return exams;
    return exams.filter((exam) => {
      const scope = examScope(exam);
      return [
        exam.name,
        exam.examType?.name ?? (exam.examTypeId ? typeNames.get(exam.examTypeId) : ""),
        exam.status,
        scope.level ?? "",
        scope.grade != null ? String(scope.grade) : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [exams, query, typeNames]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("exams.examCenter.breadcrumbs")}
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-tight">
            <ClipboardCheck size={20} className="text-primary" aria-hidden /> {t("exams.examCenter.header")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {t("exams.examCenter.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => router.refresh()}>
            <RefreshCw size={14} aria-hidden /> {t("exams.examCenter.refresh")}
          </Button>
          {tab === "rooms" ? (
            <Link href="/school/admin/exams/rooms" className={buttonVariants()}>
              <DoorOpen size={14} aria-hidden /> {t("exams.examCenter.manageRooms")}
            </Link>
          ) : (
            <Link href="/school/admin/exams/create" className={buttonVariants()}>
              <Sparkles size={14} aria-hidden /> {t("exams.examCenter.newExam")}
            </Link>
          )}
        </div>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <span>{loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
            {t("exams.examCenter.retry")}
          </Button>
        </div>
      ) : null}

      <div
        className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1"
        role="tablist"
        aria-label={t("exams.examCenter.header")}
      >
        {TABS.map((entry) => {
          const Icon = entry.icon;
          const active = tab === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`exam-panel-${entry.id}`}
              onClick={() => setTab(entry.id)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap ${
                active ? "border bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon size={14} aria-hidden /> {t(entry.labelKey)}
            </button>
          );
        })}
      </div>

      {tab === "exams" ? (
        <div id="exam-panel-exams" role="tabpanel" aria-label={t("exams.examCenter.tabs.exams")}>
          <Card>
            <CardHeader className="gap-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm">{t("exams.examCenter.examsHeader")}</CardTitle>
                  <CardDescription>
                    {t("exams.examCenter.recordsDesc", { count: filtered.length })}
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search
                    size={14}
                    className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t("exams.examCenter.search")}
                    aria-label={t("exams.examCenter.searchAria")}
                    className="ps-8"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filtered.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title={exams.length === 0 ? t("exams.examCenter.noExamsEmpty") : t("exams.examCenter.noMatchEmpty")}
                  description={
                    exams.length === 0
                      ? t("exams.examCenter.noExamsEmptyDesc")
                      : t("exams.examCenter.noMatchEmptyDesc")
                  }
                />
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40">
                      <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pe-3 ps-4 text-start font-medium">{t("exams.examCenter.exam")}</th>
                        <th className="py-2.5 pe-3 text-start font-medium">{t("exams.examCenter.date")}</th>
                        <th className="w-12 py-2.5 pe-4 text-end font-medium">
                          <span className="sr-only">{t("exams.examCenter.open")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((exam) => {
                        const scope = examScope(exam);
                        const typeName =
                          exam.examType?.name ??
                          (exam.examTypeId ? typeNames.get(exam.examTypeId) : undefined);
                        return (
                          <tr
                            key={exam.id}
                            role="link"
                            tabIndex={0}
                            onClick={() => router.push(`/school/admin/exams/${exam.id}`)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                router.push(`/school/admin/exams/${exam.id}`);
                              }
                            }}
                            className="cursor-pointer border-b last:border-0 hover:bg-muted/30"
                          >
                            <td className="py-3 pe-3 ps-4">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium"><bdi>{exam.name}</bdi></span>
                                {typeName ? <Badge variant="info">{typeName}</Badge> : null}
                                {scope.grade != null ? (
                                  <Badge variant="outline">
                                    {GRADE_KEYS[scope.grade] ? t(GRADE_KEYS[scope.grade]) : t("exams.gradeValue", { grade: scope.grade })}
                                  </Badge>
                                ) : null}
                                {scope.level ? (
                                  <Badge variant="secondary">{levelLabel(scope.level, t)}</Badge>
                                ) : null}
                              </div>
                            </td>
                            <td className="py-3 pe-3 whitespace-nowrap text-muted-foreground">
                              {examPeriod(exam, t, locale)}
                            </td>
                            <td className="py-3 pe-4 text-end">
                              <ChevronRight
                                size={16}
                                className="ms-auto text-muted-foreground rtl:-scale-x-100"
                                aria-hidden
                              />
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
      ) : (
        <div id="exam-panel-rooms" role="tabpanel" aria-label={t("exams.examCenter.tabs.rooms")}>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">{t("exams.examCenter.roomsHeader")}</CardTitle>
                  <CardDescription>
                    {t("exams.examCenter.roomsCount", {
                      count: halls.length,
                      seats: halls.reduce((sum, hall) => sum + (hall.capacity || 0), 0),
                    })}
                  </CardDescription>
                </div>
                <Link
                  href="/school/admin/exams/rooms"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {t("exams.examCenter.openRooms")}
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {halls.length === 0 ? (
                <EmptyState
                  icon={DoorOpen}
                  title={t("exams.examCenter.noRoomsEmpty")}
                  description={t("exams.examCenter.noRoomsEmptyDesc")}
                />
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40">
                      <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pe-3 ps-4 text-start font-medium">{t("exams.examCenter.roomColumn")}</th>
                        <th className="py-2.5 pe-3 text-start font-medium">{t("exams.examCenter.roomNumColumn")}</th>
                        <th className="py-2.5 pe-3 text-start font-medium">{t("exams.examCenter.capacityColumn")}</th>
                        <th className="w-12 py-2.5 pe-4 text-end font-medium">
                          <span className="sr-only">{t("exams.examCenter.manage")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {halls.map((hall) => (
                        <tr
                          key={hall.id}
                          role="link"
                          tabIndex={0}
                          onClick={() => router.push(`/school/admin/exams/rooms/${hall.id}`)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              router.push(`/school/admin/exams/rooms/${hall.id}`);
                            }
                          }}
                          className="cursor-pointer border-b last:border-0 hover:bg-muted/30"
                        >
                          <td className="py-3 pe-3 ps-4 font-medium">{classOfRoom(hall.name)}</td>
                          <td className="py-3 pe-3 tabular-nums text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              <LayoutGrid size={12} aria-hidden />
                              {roomNumberOf(hall.name) ?? "—"}
                            </span>
                          </td>
                          <td className="py-3 pe-3 tabular-nums text-muted-foreground">
                            {hall.capacity}
                          </td>
                          <td className="py-3 pe-4 text-end">
                            <ChevronRight
                              size={16}
                              className="ms-auto text-muted-foreground rtl:-scale-x-100"
                              aria-hidden
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}