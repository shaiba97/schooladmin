"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRealtimeEvent } from "@/lib/realtime/socket";
import { DayAttendanceBadge, StatChip } from "./attendance-badges";
import { DAY_OF_WEEK_KEYS, addDays, fromDayKey } from "./workdays";
import { useI18n } from "@/lib/i18n/locale-provider";
import type { MessageKey } from "@/lib/i18n/messages";

type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export type DetailRecord = {
  dateKey: string;
  status: string;
  remarks?: string | null;
  leftAt?: string | null;
};

type DetailType = "student" | "teacher" | "staff";

const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  PRESENT: "att.statusPresent",
  ABSENT: "att.statusAbsent",
  LATE: "att.statusLate",
  EXCUSED: "att.statusExcused",
  LEAVE: "att.statusOnLeave",
};

const STATUSES: Record<DetailType, { ids: string[] }> = {
  student: { ids: ["PRESENT", "ABSENT", "LATE", "EXCUSED"] },
  teacher: { ids: ["PRESENT", "ABSENT", "LEAVE"] },
  staff: { ids: ["PRESENT", "ABSENT", "LEAVE"] },
};

function statusLabel(id: string, t: Translator) {
  const key = STATUS_LABEL_KEYS[id];
  return key ? t(key) : id;
}

type Props = {
  type: DetailType;
  member: { name: string; initials: string; lines: string[]; notFound?: boolean };
  records: DetailRecord[];
  /** REGULAR non-break dayOfWeek tokens (school-wide timetable). */
  schoolDays: readonly string[];
  loadError?: string;
};

function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return null;
  const last = new Date(Date.UTC(y, m, 0));
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    from: `${y}-${pad(m)}-01`,
    to: `${y}-${pad(m)}-${pad(last.getUTCDate())}`,
    year: y,
    monthIndex: m - 1,
  };
}

function monthText(month: string, locale: string) {
  const range = monthRange(month);
  if (!range) return month;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(range.year, range.monthIndex, 1)));
}

function shiftMonth(month: string, offset: number) {
  const [y, m] = month.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1 + offset, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthCalendarRows(month: string): string[][] {
  const range = monthRange(month);
  if (!range) return [];
  const rows: string[][] = [];
  let cursor = range.from;
  const last = range.to;
  while (cursor <= last) {
    const seeds = Array.from({ length: 7 }, (_, i) => addDays(cursor, i));
    rows.push(seeds.map((key) => (key <= last ? key : "")));
    cursor = addDays(cursor, 7);
  }
  return rows;
}

export function AttendanceDetailClient(props: Props) {
  const { type, member, records, schoolDays, loadError } = props;
  const router = useRouter();
  const { t, locale } = useI18n();
  const [month, setMonth] = React.useState(currentMonth());
  const [statusFilter, setStatusFilter] = React.useState("");

  // Detail rows come from the server render; an attendance event anywhere
  // re-renders this route so the calendar shows the fresh state.
  useRealtimeEvent(["attendance.marked", "attendance_updated"], {
    onEvent: () => router.refresh(),
    onReconnect: () => router.refresh(),
  });

  const vocab = STATUSES[type];
  const range = React.useMemo(() => monthRange(month), [month]);
  const monthDisplay = range ? monthText(month, locale) : month;
  const weekdays = React.useMemo(() => t("att.weekdaysShort").split(","), [t]);
  const dateFormatter = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
    [locale],
  );

  const monthRows = React.useMemo(
    () =>
      records
        .filter((r) => (range ? r.dateKey >= range.from && r.dateKey <= range.to : false))
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [records, range],
  );

  const counts = React.useMemo(() => {
    const tally: Record<string, number> = {};
    for (const status of vocab.ids) tally[status] = 0;
    for (const row of monthRows) if (row.status in tally) tally[row.status] += 1;
    let rate: string | null;
    if (type === "student") {
      const denominator = tally.ABSENT + tally.LATE + tally.PRESENT;
      rate = denominator === 0 ? null : `${Math.round((100 * (tally.PRESENT + tally.LATE)) / denominator)}%`;
    } else {
      const denominator = tally.ABSENT + tally.PRESENT;
      rate = denominator === 0 ? null : `${Math.round((100 * tally.PRESENT) / denominator)}%`;
    }
    return { tally, rate };
  }, [monthRows, type, vocab]);

  const historyRows = React.useMemo(
    () => (statusFilter ? records.filter((r) => r.status === statusFilter) : records).slice(0, 200),
    [records, statusFilter],
  );

  const schoolSet = React.useMemo(() => {
    const known = new Set<string>(DAY_OF_WEEK_KEYS);
    const set = new Set(schoolDays.map((d) => d.trim().toUpperCase()).filter((d) => known.has(d)));
    return set;
  }, [schoolDays]);

  function isSchoolDay(dowIndex: number) {
    if (schoolSet.size === 0) return dowIndex >= 1 && dowIndex <= 5;
    return schoolSet.has(DAY_OF_WEEK_KEYS[dowIndex]);
  }

  const backHref = `/academic/attendance?tab=${type === "teacher" ? "teachers" : type === "staff" ? "staff" : "students"}`;

  return (
    <div className="space-y-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-ring"
      >
        <ArrowLeft size={14} className="rtl:-scale-x-100" />
        {t("att.back")}
      </Link>

      <div className="rounded-xl border bg-card p-5">
        <div className="flex items-center gap-4">
          {member.notFound ? (
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted text-base font-semibold text-muted-foreground">?</span>
          ) : (
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">{member.initials}</span>
          )}
          <div>
            <h1 className="text-lg font-semibold tracking-tight"><bdi>{member.name}</bdi></h1>
            <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              {member.lines.map((line, i) => (
                <span key={i}><bdi>{line}</bdi></span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {member.notFound ? (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {t("att.notVisible", { type: t(type === "student" ? "att.typeStudent" : type === "teacher" ? "att.typeTeacher" : "att.typeStaff") })}
        </p>
      ) : null}
      {loadError ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{loadError}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t("sa.prevMonth")}>
            <ChevronLeft size={15} className="rtl:-scale-x-100" />
          </Button>
          <span className="min-w-32 text-center text-sm font-medium"><bdi>{monthDisplay}</bdi></span>
          <Button variant="outline" size="sm" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t("sa.nextMonth")}>
            <ChevronRight size={15} className="rtl:-scale-x-100" />
          </Button>
          <Button variant="ghost" size="sm" className="ms-1 text-xs text-muted-foreground" onClick={() => setMonth(currentMonth())}>
            {t("att.currentMonth")}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {vocab.ids.map((id) => (
            <StatChip key={id} label={statusLabel(id, t)} value={String(counts.tally[id])} />
          ))}
          <StatChip label={t("att.rate")} value={counts.rate ?? "—"} />
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card" aria-label={t("att.calendarAria", { month: monthDisplay })}>
        <table className="w-full table-fixed text-center text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
              {weekdays.map((d, index) => (
                <th key={index} scope="col" className="px-2 py-2 font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthCalendarRows(month).map((row, i) => (
              <tr key={i} className={i === 0 ? "" : "border-t"}>
                {row.map((key, j) => {
                  if (key === "") {
                    return (
                      <td key={j} className="h-20 border-s bg-muted/20 px-1 py-1" aria-hidden>
                        <span className="text-[10px] text-muted-foreground/40">·</span>
                      </td>
                    );
                  }
                  const day = fromDayKey(key);
                  const dowIndex = day.getUTCDay();
                  const school = isSchoolDay(dowIndex);
                  if (!school) {
                    return (
                      <td key={key} className="h-20 border-s bg-muted/20 px-1 py-1 align-top" aria-label={t("att.nonSchoolDay", { date: key })}>
                        <span className="block pt-0.5 text-[10px] text-muted-foreground/40">{String(day.getUTCDate()).padStart(2, "0")}</span>
                      </td>
                    );
                  }
                  const record = monthRows.find((r) => r.dateKey === key);
                  return (
                    <td key={key} className="h-20 border-s px-1 py-1 align-top transition-colors hover:bg-muted/30">
                      <span className="block pt-0.5 text-[10px] tabular-nums text-muted-foreground">{String(day.getUTCDate()).padStart(2, "0")}</span>
                      <span className="mt-1 block">
                        {record ? <DayAttendanceBadge status={record.status} /> : <span className="text-[10px] text-muted-foreground/40" aria-label={t("att.noRecord")}>·</span>}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t("att.history")}</span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label={t("att.filterHistoryAria")}
          className="h-9 rounded-md border border-input bg-transparent px-2.5 text-sm focus-visible:outline focus-visible:outline-ring"
        >
          <option value="">{t("att.allStatuses")}</option>
          {vocab.ids.map((id) => (
            <option key={id} value={id}>{statusLabel(id, t)}</option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground">{t("att.recordsCount", { count: historyRows.length })}</span>
      </div>

      {historyRows.length === 0 ? (
        <div className="rounded-lg border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          {statusFilter ? t("att.noRecordsStatus") : t("att.noRecordsYet")}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-start text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-2.5 font-medium">{t("att.colDate")}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{t("att.colStatus")}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{t("att.colRemarks")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {historyRows.map((row, i) => {
                const day = fromDayKey(row.dateKey);
                const label = dateFormatter.format(day);
                return (
                  <tr key={`${row.dateKey}-${i}`} className="transition-colors hover:bg-muted/30">
                    <td className="px-4 py-2 tabular-nums"><bdi>{label}</bdi></td>
                    <td className="px-4 py-2"><DayAttendanceBadge status={row.status} /></td>
                    <td className="px-4 py-2 text-muted-foreground">
                      <bdi>{row.remarks || "—"}</bdi>
                      {row.leftAt ? <span className="ms-2 rounded bg-muted px-1.5 py-0.5 text-xs"><bdi>{t("att.leftAtShort", { time: row.leftAt })}</bdi></span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
