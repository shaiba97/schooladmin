import { cookies } from "next/headers";
import { LoginClient } from "@/components/auth/login-client";
import { ADMIN_TOKEN_COOKIE } from "@/lib/api/session";

type LoginPageProps = {
  searchParams: Promise<{
    email?: string | string[];
    tenant?: string | string[];
    switch?: string | string[];
  }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

/**
 * Admin sign-in. The subscribe wizard redirects here with the new school's
 * administrator email and tenant id so the account is prefilled, plus
 * `switch=1` so a browser already holding a session cookie can still reach
 * the form instead of being bounced back to the old school's dashboard.
 */
export default async function AdminLoginPage({ searchParams }: LoginPageProps) {
  const query = await searchParams;
  const email = firstValue(query.email).trim().toLowerCase();
  const rawTenant = firstValue(query.tenant).trim();
  const tenantId = UUID_PATTERN.test(rawTenant) ? rawTenant : "";
  const switchRequested = firstValue(query.switch) === "1";

  const cookieStore = await cookies();
  const hasSession = Boolean(cookieStore.get(ADMIN_TOKEN_COOKIE)?.value);

  return (
    <LoginClient
      initialEmail={email}
      initialTenantId={tenantId}
      signedInNotice={switchRequested && hasSession}
    />
  );
}
