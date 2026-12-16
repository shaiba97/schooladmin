import type { MessageKey } from "@/lib/i18n/messages";

type T = (key: MessageKey, params?: Record<string, string | number>) => string;

const PORTAL_KEYS: Record<string, MessageKey> = {
  ACADEMIC: "adm.portalAcademic",
  FINANCIAL: "adm.portalFinancial",
  RECEPTION: "adm.portalReception",
  TRANSPORT: "adm.portalTransport",
  STUDENT: "adm.portalStudent",
  TEACHER: "adm.portalTeacher",
  GUARDIAN: "adm.portalGuardian",
  ADMIN: "adm.portalAdmin",
  SYSTEM: "adm.portalSystem",
};

export function portalLabel(portal: string, t: T): string {
  const key = PORTAL_KEYS[portal.toUpperCase()];
  if (key) return t(key);
  const cleaned = portal.toLowerCase().replace(/_/g, " ");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

const SUBSCRIPTION_STATUS_KEYS: Record<string, MessageKey> = {
  ACTIVE: "adm.subActive",
  EXPIRING_SOON: "adm.subExpiringSoon",
  EXPIRED: "adm.subExpired",
  LOCKED: "adm.subLocked",
  NO_SUBSCRIPTION: "adm.subNone",
};

export function subscriptionStatusLabel(status: string, t: T): string {
  const key = SUBSCRIPTION_STATUS_KEYS[status];
  return key ? t(key) : status.replace(/_/g, " ");
}
