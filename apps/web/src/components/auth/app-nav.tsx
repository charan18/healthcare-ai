"use client";

import { useQuery } from "@tanstack/react-query";
import type { PermissionKey } from "@hwp/types";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { OrganizationSwitcher } from "@/components/auth/organization-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { apiClient } from "@/lib/api";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  /** When set, the item renders only if the user holds the permission. */
  requiredPermission?: PermissionKey;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/account", label: "Account" },
  { href: "/account/users", label: "Users", requiredPermission: "user.read" },
  {
    href: "/account/members",
    label: "Members",
    requiredPermission: "member.read",
  },
  {
    href: "/account/settings",
    label: "Settings",
    requiredPermission: "organization.settings.read",
  },
  {
    href: "/workforce",
    label: "Workforce",
    requiredPermission: "workforce.read",
  },
  { href: "/health", label: "System status" },
];

/** Authenticated navigation — items filtered by live permissions. */
export function AppNav() {
  const pathname = usePathname();
  const me = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiClient.users.me(),
  });

  const permissions = new Set(me.data?.permissions ?? []);

  return (
    <header className="border-b">
      <div className="container flex h-14 items-center justify-between">
        <Link href="/account" className="text-sm font-semibold tracking-tight">
          Healthcare Workforce Platform
        </Link>
        <nav className="flex items-center gap-4" aria-label="Application">
          <OrganizationSwitcher />
          {NAV_ITEMS.filter(
            (item) =>
              !item.requiredPermission ||
              permissions.has(item.requiredPermission),
          ).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm transition-colors",
                pathname === item.href
                  ? "font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
