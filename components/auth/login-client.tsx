"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogIn, Globe, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/locale-provider";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TenantLockedNotice } from "@/components/portal/tenant-locked-notice";
import { clearTenantLock, notifyTenantLock, tenantLockFromBody, type TenantLockNotice } from "@/lib/tenant-lock";

type TenantOption = { id: string; name: string };

type LoginResult =
  | { ok: true; roles: string[] }
  | { ok: false; message: string; tenants?: TenantOption[]; lock?: TenantLockNotice };

async function postLogin(identifier: string, password: string, tenantId?: string): Promise<LoginResult> {
  const response = await fetch("/api/session/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier,
      password,
      ...(tenantId ? { tenantId } : {}),
    }),
  });
  if (response.ok) {
    const data = await response.json().catch(() => ({}));
    const roles =
      data && typeof data === "object" && Array.isArray((data as { roles?: unknown }).roles)
        ? ((data as { roles: string[] }).roles ?? [])
        : [];
    try {
      window.sessionStorage.setItem("ad_roles", JSON.stringify(roles));
    } catch {
      // Storage unavailable — nav gates deny by default, login still works.
    }
    return { ok: true, roles };
  }
  const data = await response.json().catch(() => undefined);
  const message =
    typeof data === "object" && data && "message" in data
      ? String((data as { message: unknown }).message)
      : "Sign in failed";
  const tenants =
    response.status === 409 &&
    data &&
    typeof data === "object" &&
    "tenants" in data &&
    Array.isArray((data as { tenants: unknown }).tenants)
      ? ((data as { tenants: TenantOption[] }).tenants ?? [])
      : undefined;
  const lock = tenantLockFromBody(data) ?? undefined;
  return { ok: false, message, tenants, lock };
}

type LoginClientProps = {
  initialEmail?: string;
  initialTenantId?: string;
  signedInNotice?: boolean;
};

export function LoginClient({
  initialEmail = "",
  initialTenantId = "",
  signedInNotice = false,
}: LoginClientProps) {
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();
  const [identifier, setIdentifier] = React.useState(initialEmail);
  const [password, setPassword] = React.useState("");
  const [tenants, setTenants] = React.useState<TenantOption[]>([]);
  const [tenantId, setTenantId] = React.useState(initialTenantId);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState("");

  async function submit(selectedTenantId?: string) {
    setPending(true);
    setError("");
    try {
      const result = await postLogin(identifier.trim(), password, selectedTenantId);
      if (!result.ok && result.tenants && result.tenants.length > 0) {
        setTenants(result.tenants);
        setError("");
        return;
      }
      if (!result.ok && result.lock) {
        // The backend refused this account's school (TENANT_LOCKED). Show
        // the same locked-out explainer the portals show; "Try another
        // account" clears it so retrying with a different identifier works.
        notifyTenantLock(result.lock);
        return;
      }
      if (!result.ok) {
        setError(result.message);
        return;
      }
      clearTenantLock();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(t("login.errorUnavailable"));
    } finally {
      setPending(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!identifier.trim() || !password) {
      setError(t("login.errorRequired"));
      return;
    }
    void submit(tenantId || undefined);
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center p-4 relative">
      <TenantLockedNotice onRetry={() => clearTenantLock()} />
      {signedInNotice && (
        <p
          role="status"
          className="mb-3 rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground"
        >
          {t("login.switchNotice")}
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <LogIn size={16} className="text-muted-foreground" aria-hidden />
            {t("login.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="login-email">{t("login.email")}</Label>
              <Input
                id="login-email"
                type="email"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                placeholder={t("login.emailPlaceholder")}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                inputMode="email"
                spellCheck={false}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="login-password">{t("login.password")}</Label>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("login.password")}
                autoComplete="current-password"
                required
              />
            </div>
            {tenants.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="login-tenant">{t("login.school")}</Label>
                <select
                  id="login-tenant"
                  value={tenantId}
                  onChange={(event) => setTenantId(event.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-sm"
                  required
                >
                  <option value="">{t("login.schoolPlaceholder")}</option>
                  {tenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={pending || !identifier.trim() || !password || (tenants.length > 0 && !tenantId)}>
              {pending ? t("login.signingIn") : tenants.length > 0 ? t("login.continue") : t("login.signIn")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {t("login.footer")}
            </p>
          </form>
        </CardContent>
      </Card>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          type="button"
        >
          <Globe size={16} />
          {locale === "en" ? "English" : "العربية"}
          <ChevronDown size={14} className="ms-auto opacity-60" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[140px]">
          <DropdownMenuItem onClick={() => setLocale("en")}>
            English
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setLocale("ar")}>
            العربية
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}