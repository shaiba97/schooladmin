"use client";

import * as React from "react";
import { adminApiFetch, ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, UserCog, ShieldCheck, ShieldOff } from "lucide-react";
import { useI18n } from "@/lib/i18n/locale-provider";

type MembershipRow = {
  id: string;
  status: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  roles: Array<{ role: { slug: string; name: string } | null }>;
};

export default function UsersPage() {
  const { t } = useI18n();
  const [users, setUsers] = React.useState<MembershipRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");

  async function load() {
    try {
      setLoading(true);
      const res = await adminApiFetch<{ data: MembershipRow[] }>("/memberships?page=1&limit=200");
      setUsers(res.data || []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("people.errorLoadMemberships"));
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, []);

  async function toggleStatus(user: MembershipRow) {
    const newStatus = user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await adminApiFetch(`/memberships/${user.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: newStatus }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("people.errorUpdateStatus"));
    }
  }

  const filtered = users.filter(
    (u) =>
      `${u.user.firstName} ${u.user.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
      u.user.email.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t("systemUsers.title")}</h1>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog size={18} />
            {t("systemUsers.members")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="ps-9"
                placeholder={t("systemUsers.searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">{t("people.loading")}</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("systemUsers.empty")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-start">
                    <th className="pb-2 pe-4 font-medium">{t("people.colName")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colEmail")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colRoles")}</th>
                    <th className="pb-2 pe-4 font-medium">{t("people.colStatus")}</th>
                    <th className="pb-2 text-end font-medium">{t("people.colActions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((membership) => (
                    <tr key={membership.id} className="border-b last:border-0">
                      <td className="py-3 pe-4 font-medium">
                        {membership.user.firstName} {membership.user.lastName}
                      </td>
                      <td className="py-3 pe-4"><bdi dir="ltr">{membership.user.email}</bdi></td>
                      <td className="py-3 pe-4">
                        <div className="flex flex-wrap gap-1">
                          {membership.roles
                            .map((mr) => mr.role?.slug)
                            .filter(Boolean)
                            .map((role) => (
                              <Badge key={role} variant="secondary">
                                {role}
                              </Badge>
                            ))}
                        </div>
                      </td>
                      <td className="py-3 pe-4">
                        <Badge variant={membership.status === "ACTIVE" ? "default" : "destructive"}>
                          {membership.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void toggleStatus(membership)}
                        >
                          {membership.status === "ACTIVE" ? (
                            <>
                              <ShieldOff size={14} className="me-1" />
                              {t("systemStaff.suspend")}
                            </>
                          ) : (
                            <>
                              <ShieldCheck size={14} className="me-1" />
                              {t("systemUsers.activate")}
                            </>
                          )}
                        </Button>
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
  );
}
