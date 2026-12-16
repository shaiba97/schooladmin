"use client";

import * as React from "react";
import { CalendarClock, Lock, ShieldCheck } from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { requestTierChange } from "@/lib/api/school-admin";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n/locale-provider";
import { portalLabel, subscriptionStatusLabel } from "@/components/admin/school-labels";

const STATUS_VARIANT = {
  ACTIVE: "default",
  EXPIRING_SOON: "secondary",
  EXPIRED: "destructive",
  LOCKED: "destructive",
  NO_SUBSCRIPTION: "outline",
} as const;

/** The years a school may ask a term for. A year is the shortest term. */
const TERM_YEARS = [1, 2, 3, 4, 5] as const;

function money(value: number, currency: string) {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function moneyWhole(value: number, currency: string) {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  });
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toISOString().slice(0, 10);
}

export function SubscriptionCard({
  subscription,
  portals,
  upgrades,
}: {
  subscription: {
    tier: string;
    tierName: string;
    status: string;
    subscriptionStatus: keyof typeof STATUS_VARIANT;
    startedAt: string;
    expiresAt: string | null;
    daysRemaining: number | null;
    durationDays: number;
    studentCount: number;
    yearlyPrice: number;
    monthlyPrice: number;
    currency: string;
    portals: string[];
  } | null;
  portals: Array<{ portal: string; unlocked: boolean }>;
  upgrades: Array<{
    id: string;
    code: string;
    name: string;
    tier: string;
    yearlyPrice: number;
    monthlyPrice: number;
    currency: string;
    durationDays: number;
    portals: string[];
  }>;
}) {
  const { t } = useI18n();
  const [asking, setAsking] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  // The tier the school asks for, a term of whole years, and what the term
  // would cost the school.
  const [requestedPlanId, setRequestedPlanId] = React.useState("");
  const [years, setYears] = React.useState(1);

  if (!subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("adm.subscription")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {t("adm.noLicence")}
          </p>
        </CardContent>
      </Card>
    );
  }

  const days = subscription.daysRemaining;
  const remaining =
    days === null
      ? t("adm.noEndDate")
      : days < 0
        ? t("adm.expiredAgo", { days: Math.abs(days) })
        : t("adm.daysRemaining", { days });

  async function send() {
    setSending(true);
    setError(null);
    try {
      await requestTierChange({ planId: requestedPlanId, years, note });
      setSent(true);
      setAsking(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : t("adm.errorSendRequest"),
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-sm">{subscription.tierName}</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{subscription.tier}</Badge>
              <Badge variant={STATUS_VARIANT[subscription.subscriptionStatus]}>
                {subscriptionStatusLabel(subscription.subscriptionStatus, t)}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">{t("adm.monthlyAmount")}</dt>
              <dd className="font-mono text-lg">
                <bdi dir="ltr">{money(subscription.monthlyPrice, subscription.currency)}</bdi>
              </dd>
              <dd className="text-xs text-muted-foreground">
                {t("adm.perYear", { amount: moneyWhole(subscription.yearlyPrice, subscription.currency) })}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">{t("adm.licensedStudents")}</dt>
              <dd className="font-mono text-lg">{subscription.studentCount}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">{t("adm.started")}</dt>
              <dd className="font-mono text-sm">
                <bdi dir="ltr">{formatDate(subscription.startedAt)}</bdi>
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">{t("adm.expires")}</dt>
              <dd className="font-mono text-sm">
                <bdi dir="ltr">{formatDate(subscription.expiresAt)}</bdi>
              </dd>
              <dd
                className={`text-xs ${
                  days !== null && days <= 30
                    ? "text-amber-600 dark:text-amber-500"
                    : "text-muted-foreground"
                }`}
              >
                {remaining}
              </dd>
            </div>
          </dl>

          {subscription.subscriptionStatus === "EXPIRING_SOON" ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-amber-600 dark:text-amber-500">
              <CalendarClock size={15} aria-hidden />
              {t("adm.expiringSoon")}
            </p>
          ) : null}

          {sent ? (
            <p className="mt-4 text-sm text-muted-foreground">
              {t("adm.requestSent")}
            </p>
          ) : null}

          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setSent(false);
                setRequestedPlanId(
                  upgrades.find((entry) => entry.code !== subscription.tier)?.id ??
                    "",
                );
                setYears(1);
                setAsking(true);
              }}
            >
              {t("adm.requestTierChange")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("adm.portalsIncluded")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {portals.map((row) => (
              <li
                key={row.portal}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  row.unlocked
                    ? "border-border"
                    : "border-dashed text-muted-foreground opacity-70"
                }`}
              >
                {row.unlocked ? (
                  <ShieldCheck size={15} className="text-primary" aria-hidden />
                ) : (
                  <Lock size={15} aria-hidden />
                )}
                <span className="capitalize">{portalLabel(row.portal, t)}</span>
                {!row.unlocked ? (
                  <Badge variant="outline" className="ms-auto text-[10px]">
                    {t("adm.upgrade")}
                  </Badge>
                ) : null}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {asking ? (
        <RequestTierDialog
          currentTier={subscription.tier}
          upgrades={upgrades}
          years={years}
          onYearsChange={setYears}
          planId={requestedPlanId}
          onPlanChange={(id) => {
            setRequestedPlanId(id);
            setSent(false);
          }}
          note={note}
          onNoteChange={setNote}
          onClose={() => setAsking(false)}
          onSend={() => void send()}
          sending={sending}
          error={error}
        />
      ) : null}
    </div>
  );
}

function RequestTierDialog({
  currentTier,
  upgrades,
  years,
  onYearsChange,
  planId,
  onPlanChange,
  note,
  onNoteChange,
  onClose,
  onSend,
  sending,
  error,
}: {
  currentTier: string;
  upgrades: Array<{
    id: string;
    code: string;
    name: string;
    tier: string;
    yearlyPrice: number;
    monthlyPrice: number;
    currency: string;
    portals: string[];
  }>;
  years: number;
  onYearsChange: (years: number) => void;
  planId: string;
  onPlanChange: (planId: string) => void;
  note: string;
  onNoteChange: (note: string) => void;
  onClose: () => void;
  onSend: () => void;
  sending: boolean;
  error: string | null;
}) {
  const { t } = useI18n();
  const choices = upgrades.filter((entry) => entry.code !== currentTier);
  const chosen = choices.find((entry) => entry.id === planId);
  const due = chosen ? chosen.yearlyPrice * years : 0;

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("adm.requestTierDialog")}</DialogTitle>
          <DialogDescription>
            {t("adm.requestTierDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tier-target">{t("adm.tier")}</Label>
          <select
            id="tier-target"
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed dark:bg-input/30"
            value={planId}
            onChange={(event) => onPlanChange(event.target.value)}
          >
            <option value="" disabled>
              {t("adm.chooseTier")}
            </option>
            {choices.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name} ({entry.code})
              </option>
            ))}
          </select>
          {chosen ? (
            <p className="text-xs text-muted-foreground">
              {t("adm.tierSummary", {
                yearly: money(chosen.yearlyPrice, chosen.currency),
                monthly: money(chosen.monthlyPrice, chosen.currency),
                count: chosen.portals.length,
              })}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tier-years">{t("adm.term")}</Label>
          <div className="flex gap-1" role="group" aria-label={t("adm.termYearsAria")}>
            {TERM_YEARS.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={years === option ? "default" : "outline"}
                onClick={() => onYearsChange(option)}
                aria-pressed={years === option}
              >
                {option === 1 ? t("adm.yearOne") : t("adm.yearsMany", { count: option })}
              </Button>
            ))}
          </div>
          {chosen && due > 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("adm.dueForTerm", { amount: moneyWhole(due, chosen.currency) })}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tier-note">{t("adm.anythingElse")}</Label>
          <Textarea
            id="tier-note"
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder={t("adm.termNotePlaceholder")}
            rows={3}
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            onClick={() => onSend()}
            disabled={sending || !planId}
          >
            {sending ? t("adm.sending") : t("adm.sendRequest")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
