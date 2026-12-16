"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, Search } from "lucide-react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TeacherAvatar } from "@/components/teachers/teacher-avatar";
import {
  deptName,
  fullName,
  listTeachers,
  profileImageDocument,
} from "@/lib/api/teachers";
import type { ApiDepartment, ApiPaginated, ApiTeacher } from "@/lib/api/types";
import { academicErrorMessage } from "@/lib/format";
import { useI18n } from "@/lib/i18n/locale-provider";

function formatDOB(dob?: string | null) {
  if (!dob) return "—";
  try {
    return new Date(dob).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return dob;
  }
}

/**
 * Read-only mirror of the Academic Affairs teachers directory: same table,
 * same filters — every write control (Add/Edit/Deactivate/Delete) removed,
 * and the only row action is View (profile navigation).
 */
export function TeachersDirectoryClient({
  initialData,
  departments = [],
  initialError = "",
  departmentsError = "",
}: {
  initialData: ApiPaginated<ApiTeacher>;
  departments?: ApiDepartment[];
  initialError?: string;
  departmentsError?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [data, setData] = React.useState(initialData);
  const [error, setError] = React.useState(initialError);
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [deptFilter, setDeptFilter] = React.useState("ALL");

  async function retry() {
    setLoading(true);
    setError("");
    try {
      const refreshed = await listTeachers({ page: 1, limit: 100 });
      setData(refreshed);
    } catch (cause) {
      setError(academicErrorMessage(cause, t("teachers.errorLoad")));
    } finally {
      setLoading(false);
    }
  }

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.data.filter((teacher) => {
      if (deptFilter !== "ALL" && teacher.departmentId !== deptFilter) return false;
      if (!q) return true;
      const haystack = [fullName(teacher), teacher.user?.phone ?? "", teacher.employeeNumber ?? "", deptName(teacher, departments)].join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [data.data, departments, deptFilter, search]);

  const columns: Column<ApiTeacher>[] = [
    {
      id: "teacher",
      header: t("teachers.colTeacher"),
      accessor: (teacher) => {
        const photo = profileImageDocument(teacher);
        return (
          <span className="flex items-center gap-3">
            <TeacherAvatar teacher={teacher} photoObjectKey={photo?.objectKey} size="sm" />
            <span className="font-medium truncate min-w-0"><bdi>{fullName(teacher)}</bdi></span>
          </span>
        );
      },
      sortable: true,
    },
    {
      id: "employeeNumber",
      header: t("teachers.colEmployeeNo"),
      accessor: (teacher) => <bdi dir="ltr" className="font-mono text-xs tabular-nums">{teacher.employeeNumber || "—"}</bdi>,
      sortable: true,
    },
    {
      id: "department",
      header: t("teachers.colDepartment"),
      accessor: (teacher) => <Badge variant="outline"><bdi>{deptName(teacher, departments)}</bdi></Badge>,
      sortable: true,
    },
    {
      id: "phone",
      header: t("people.colPhone"),
      accessor: (teacher) => <bdi dir="ltr" className="font-mono text-xs tabular-nums">{teacher.user?.phone || "—"}</bdi>,
      sortable: true,
    },
    {
      id: "dateOfBirth",
      header: t("teachers.colDateOfBirth"),
      accessor: (teacher) => <bdi dir="ltr" className="text-sm">{formatDOB(teacher.dateOfBirth)}</bdi>,
      sortable: true,
    },
    {
      id: "status",
      header: t("people.colStatus"),
      accessor: (teacher) => <Badge variant={teacher.status === "ACTIVE" ? "success" : "muted"}>{teacher.status}</Badge>,
      sortable: true,
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t("academic.teachers.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t("teachers.directorySubtitle")}</p>
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void retry()} disabled={loading}>{t("common.retry")}</Button>
        </div>
      ) : null}
      {departmentsError ? (
        <p role="note" className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">{t("teachers.departmentsWarning")} {departmentsError}</p>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute start-2.5 top-2.5 text-muted-foreground" aria-hidden />
          <Input placeholder={t("teachers.searchPlaceholder")} value={search} onChange={(event) => setSearch(event.target.value)} className="ps-8" aria-label={t("teachers.searchAria")} />
        </div>
        <select
          value={deptFilter}
          onChange={(event) => setDeptFilter(event.target.value)}
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
          aria-label={t("teachers.filterDepartmentAria")}
        >
          <option value="ALL">{t("people.departments.all")}</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>{department.name}</option>
          ))}
        </select>
      </div>

      {loading && data.data.length === 0 ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((item) => <Skeleton key={item} className="h-12 w-full" />)}
        </div>
      ) : filtered.length === 0 && data.data.length === 0 ? (
        <EmptyState title={t("teachers.emptyTitle")} description={t("teachers.emptyDescription")} />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          getRowId={(teacher) => teacher.id}
          onRowClick={(teacher) => router.push(`/academic/teachers/${teacher.id}`)}
          rowActions={[
            { label: t("teachers.view"), icon: <Eye size={14} />, onClick: (teacher) => router.push(`/academic/teachers/${teacher.id}`) },
          ]}
          emptyTitle={t("teachers.noMatchTitle")}
          emptyDescription={t("teachers.noMatchDescription")}
        />
      )}
      {loading && data.data.length > 0 ? <p role="status" className="text-xs text-muted-foreground">{t("teachers.refreshing")}</p> : null}
    </div>
  );
}
