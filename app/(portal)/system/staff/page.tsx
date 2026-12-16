"use client";

import * as React from "react";
import { adminApiFetch, ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AddStaffModal,
  POSITION_LABEL,
  POSITION_LABEL_KEYS,
  type StaffMember,
  type StaffPositionKey,
} from "@/components/admin/add-staff-modal";
import { schoolAdminOverview } from "@/lib/api/school-admin";
import type { ApiSchoolAdminOverview } from "@/lib/api/types";
import { Search, Plus, MoreVertical, Pencil, Trash2, ShieldCheck, ShieldOff, Eye, KeyRound } from "lucide-react";
import { useI18n } from "@/lib/i18n/locale-provider";

const POSITION_KEYS = Object.keys(POSITION_LABEL) as StaffPositionKey[];

export default function StaffPage() {
  const { t } = useI18n();
  const [staff, setStaff] = React.useState<StaffMember[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<StaffMember | null>(null);
  const [viewing, setViewing] = React.useState<StaffMember | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<StaffMember | null>(null);
  const [resetTarget, setResetTarget] = React.useState<StaffMember | null>(null);
  const [newPassword, setNewPassword] = React.useState("");
  const [showResetPassword, setShowResetPassword] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);

  // Tier-gated position list for the add/edit modal. A failed overview only
  // degrades to "show all" — the server still refuses off-tier positions.
  const [allowedPositions, setAllowedPositions] = React.useState<ApiSchoolAdminOverview["allowedPositions"] | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    schoolAdminOverview()
      .then((overview) => { if (!cancelled) setAllowedPositions(overview.allowedPositions ?? null); })
      .catch(() => { if (!cancelled) setAllowedPositions(null); });
    return () => { cancelled = true; };
  }, []);

  async function load() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (roleFilter) params.set("role", roleFilter);
      if (statusFilter) params.set("status", statusFilter);
      const data = await adminApiFetch<StaffMember[]>(`/staff?${params.toString()}`);
      setStaff(data || []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("people.errorLoadStaff"));
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, [search, roleFilter, statusFilter]);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(member: StaffMember) {
    setEditing(member);
    setDialogOpen(true);
  }

  async function toggleStatus(member: StaffMember) {
    const newStatus = member.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      await adminApiFetch(`/staff/${member.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("people.errorUpdateStatus"));
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    try {
      await adminApiFetch(`/staff/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("people.errorDelete"));
    }
  }

  async function resetPassword() {
    if (!resetTarget || newPassword.length < 8) return;
    setResetting(true);
    try {
      await adminApiFetch(`/staff/${resetTarget.id}/password`, {
        method: "PATCH",
        body: JSON.stringify({ password: newPassword }),
      });
      setResetTarget(null);
      setNewPassword("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("people.errorResetPassword"));
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t("systemStaff.title")}</h1>
        <Button onClick={openCreate}>
          <Plus size={16} data-icon="inline-start" />
          {t("systemStaff.add")}
        </Button>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("systemStaff.directory")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="ps-9"
                placeholder={t("systemStaff.searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder={t("systemStaff.allPositions")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t("systemStaff.allPositions")}</SelectItem>
                {POSITION_KEYS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(POSITION_LABEL_KEYS[k])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder={t("systemStaff.allStatus")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t("systemStaff.allStatus")}</SelectItem>
                <SelectItem value="ACTIVE">{t("status.active")}</SelectItem>
                <SelectItem value="SUSPENDED">{t("systemStaff.suspended")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">{t("people.loading")}</p>
          ) : staff.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("systemStaff.empty")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-start">
                    <th className="pb-2 pe-4 font-medium">{t("people.colName")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colPosition")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colPhone")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colSystemAccess")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colStatus")}</th>
                    <th className="pb-2 text-end font-medium">{t("people.colActions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((member) => (
                    <tr key={member.id} className="border-b last:border-0">
                      <td className="py-3 pe-4 font-medium"><bdi>{member.firstName} {member.lastName}</bdi></td>
                      <td className="py-3 pe-4">
                        <Badge variant="secondary"><bdi>{member.positionTitle}</bdi></Badge>
                      </td>
                      <td className="py-3 pe-4 tabular-nums"><bdi dir="ltr">{member.phone}</bdi></td>
                      <td className="py-3 pe-4">
                        {member.hasSystemAccess ? (
                          <Badge>{t("systemStaff.portalAccess")}</Badge>
                        ) : (
                          <Badge variant="secondary">{t("systemStaff.staffOnly")}</Badge>
                        )}
                      </td>
                      <td className="py-3 pe-4">
                        <Badge variant={member.status === "ACTIVE" ? "default" : "destructive"}>
                          {member.status === "ACTIVE" ? t("status.active") : t("systemStaff.suspended")}
                        </Badge>
                      </td>
                      <td className="py-3 text-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground ring-offset-background transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
                            <MoreVertical size={16} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setViewing(member)}>
                              <Eye size={14} className="me-2" />
                              {t("systemStaff.view")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEdit(member)}>
                              <Pencil size={14} className="me-2" />
                              {t("common.edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => { setResetTarget(member); setNewPassword(""); }}
                              disabled={!member.hasSystemAccess}
                            >
                              <KeyRound size={14} className="me-2" />
                              {t("systemStaff.resetPassword")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => void toggleStatus(member)}>
                              {member.status === "ACTIVE" ? (
                                <>
                                  <ShieldOff size={14} className="me-2" />
                                  {t("systemStaff.suspend")}
                                </>
                              ) : (
                                <>
                                  <ShieldCheck size={14} className="me-2" />
                                  {t("systemStaff.reactivate")}
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setDeleteTarget(member)}
                              className="text-destructive"
                            >
                              <Trash2 size={14} className="me-2" />
                              {t("common.delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <AddStaffModal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSaved={() => void load()}
        initial={editing}
        allowedPositions={allowedPositions ?? undefined}
      />

      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("systemStaff.details")}</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 py-4">
              <div>
                <p className="text-sm text-muted-foreground">{t("people.colName")}</p>
                <p className="font-medium"><bdi>{viewing.firstName} {viewing.lastName}</bdi></p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("systemStaff.staffId")}</p>
                <p className="font-medium tabular-nums"><bdi dir="ltr">{viewing.staffNumber}</bdi></p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("people.colPhone")}</p>
                <p className="font-medium tabular-nums"><bdi dir="ltr">{viewing.phone}</bdi></p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("people.colPosition")}</p>
                <Badge variant="secondary"><bdi>{viewing.positionTitle}</bdi></Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("people.colSystemAccess")}</p>
                {viewing.hasSystemAccess ? (
                  <Badge>{t("systemStaff.portalAccess")}</Badge>
                ) : (
                  <Badge variant="secondary">{t("systemStaff.staffOnly")}</Badge>
                )}
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("people.colStatus")}</p>
                <Badge variant={viewing.status === "ACTIVE" ? "default" : "destructive"}>
                  {viewing.status}
                </Badge>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetTarget} onOpenChange={(open) => { if (!open) setResetTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("systemStaff.resetPassword")}{resetTarget ? ` — ${resetTarget.firstName} ${resetTarget.lastName || ""}` : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <Label htmlFor="reset-password">{t("systemStaff.newPassword")}</Label>
            <div className="relative">
              <Input
                id="reset-password"
                type={showResetPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("systemStaff.passwordPlaceholder")}
                className="pe-10"
              />
              <button
                type="button"
                onClick={() => setShowResetPassword(!showResetPassword)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showResetPassword ? t("systemStaff.hide") : t("systemStaff.show")}
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={() => void resetPassword()} disabled={resetting || newPassword.length < 8}>
              {resetting ? t("systemStaff.resetting") : t("systemStaff.resetPassword")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("systemStaff.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? t("systemStaff.deleteConfirm", { name: `${deleteTarget.firstName} ${deleteTarget.lastName}` }) : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void remove()}>{t("common.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
