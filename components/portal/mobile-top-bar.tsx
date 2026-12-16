"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Globe, Menu, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS_DATA } from "@/components/portal/sidebar";
import { useSessionRoles } from "@/components/auth/session-roles";
import { useI18n } from "@/lib/i18n/locale-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function MobileTopBar() {
  const pathname = usePathname();
  const roles = useSessionRoles();
  const { t, locale, setLocale } = useI18n();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function sectionVisible(section: { roles: string[] }, userRoles: string[] | null): boolean {
    if (!userRoles || !section.roles) return false;
    return section.roles.some((role) => userRoles.includes(role));
  }

  return (
    <div className="fixed inset-x-0 top-0 z-40 border-b bg-background/95 backdrop-blur print:hidden md:hidden">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-label={open ? t("shell.closeMenu") : t("shell.openMenu")}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
        </button>
        <ShieldCheck size={20} className="shrink-0 text-muted-foreground" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t("shell.adminPortal")}
        </p>
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            aria-label={t("shell.language")}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Globe size={16} aria-hidden />
            <span>{locale === "en" ? "EN" : "AR"}</span>
            <ChevronDown size={12} className="opacity-60" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[140px]">
            <DropdownMenuItem
              className={"cursor-pointer" + (locale === "en" ? " bg-accent text-accent-foreground" : "")}
              onClick={() => setLocale("en")}
            >
              English
            </DropdownMenuItem>
            <DropdownMenuItem
              className={"cursor-pointer" + (locale === "ar" ? " bg-accent text-accent-foreground" : "")}
              onClick={() => setLocale("ar")}
            >
              العربية
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {open && (
        <nav
          aria-label={t("shell.adminPortal")}
          className="max-h-[70vh] overflow-y-auto border-t bg-background px-4 py-3"
        >
          <div className="flex flex-col gap-4">
            {NAV_SECTIONS_DATA.filter((section) => sectionVisible(section, roles)).map((section) => (
              <div key={section.titleKey}>
                <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {t(section.titleKey as keyof typeof t)}
                </p>
                <div className="mt-1 flex flex-col gap-1">
                  {section.items.map((item) => {
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <Icon size={18} aria-hidden />
                        {t(item.labelKey as keyof typeof t)}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}