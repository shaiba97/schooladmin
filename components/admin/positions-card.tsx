"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { createSchoolPosition, deleteSchoolPosition } from "@/lib/api/school-admin";
import type { ApiSchoolPosition } from "@/lib/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/locale-provider";
import { portalLabel } from "@/components/admin/school-labels";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * The positions a school holds, and the ones it may create. A position
 * belongs to a portal, and a school may only hold positions for the portals
 * its plan grants - so the portal list here is the tier's list, and the
 * server refuses anything else.
 */
export function PositionsCard({
  positions,
  allowedPositions,
  portals,
  onChanged,
}: {
  positions: ApiSchoolPosition[];
  allowedPositions: Array<{ position: string; label: string }>;
  portals: Array<{ portal: string; unlocked: boolean }>;
  onChanged: () => Promise<void> | void;
}) {
  const { t } = useI18n();
  const [creating, setCreating] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [portal, setPortal] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null);

  const unlockedPortals = portals.filter((row) => row.unlocked);

  React.useEffect(() => {
    if (!portal && unlockedPortals.length > 0) {
      setPortal(unlockedPortals[0].portal);
    }
  }, [portal, unlockedPortals]);

  async function create() {
    if (!title.trim() || !portal) {
      setError(t("adm.errorPositionName"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createSchoolPosition({ title: title.trim(), portal });
      setTitle("");
      setCreating(false);
      await onChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : t("adm.errorCreatePosition"),
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setPendingDelete(id);
    setError(null);
    try {
      await deleteSchoolPosition(id);
      await onChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : t("adm.errorDeletePosition"),
      );
    } finally {
      setPendingDelete(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-sm">{t("adm.positions")}</CardTitle>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={unlockedPortals.length === 0}
            onClick={() => setCreating(true)}
          >
            <Plus size={14} aria-hidden />
            {t("adm.newPosition")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {allowedPositions.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("adm.allowedPositions", { list: allowedPositions.map((row) => row.label).join("، ") })}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t("adm.noPortalInPlan")}
          </p>
        )}

        {error ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {positions.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {t("adm.noPositions")}
          </p>
        ) : (
          <ul className="mt-4 divide-y border-t">
            {positions.map((position) => (
              <li
                key={position.id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium"><bdi>{position.name}</bdi></p>
                  <p className="text-xs text-muted-foreground">
                    {position.portal
                      ? t("adm.portalSuffix", { portal: portalLabel(position.portal, t) })
                      : t("adm.noPortal")}
                    {position.members > 0
                      ? ` · ${t("adm.membersCount", { count: position.members })}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {position.portal ? (
                    <Badge variant="outline" className="capitalize">
                      {portalLabel(position.portal, t)}
                    </Badge>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={
                      position.members > 0 ||
                      pendingDelete === position.id ||
                      position.isSystemRole
                    }
                    title={
                      position.members > 0
                        ? t("adm.deleteMoveFirst")
                        : position.isSystemRole
                          ? t("adm.deleteSystemRole")
                          : t("adm.deletePosition")
                    }
                    onClick={() => void remove(position.id)}
                  >
                    <Trash2 size={14} aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      {creating ? (
        <Dialog open onOpenChange={(open) => (open ? undefined : setCreating(false))}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t("adm.newPosition")}</DialogTitle>
              <DialogDescription>
                {t("adm.positionDialogDesc")}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="position-title">{t("adm.title")}</Label>
                <Input
                  id="position-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t("adm.titlePlaceholder")}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="position-portal">{t("adm.portal")}</Label>
                <Select value={portal} onValueChange={setPortal}>
                  <SelectTrigger id="position-portal">
                    <SelectValue placeholder={t("adm.choosePortal")} />
                  </SelectTrigger>
                  <SelectContent>
                    {unlockedPortals.map((row) => (
                      <SelectItem key={row.portal} value={row.portal}>
                        {portalLabel(row.portal, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreating(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="button" disabled={saving} onClick={() => void create()}>
                {saving ? t("adm.creating") : t("adm.createPosition")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </Card>
  );
}
