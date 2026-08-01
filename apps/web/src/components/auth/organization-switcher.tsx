"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";
import type { MembershipSummary } from "@hwp/types";

import { apiClient } from "@/lib/api";
import {
  setActiveOrganizationId,
  useActiveOrganizationId,
} from "@/lib/organization";

/**
 * Organization switcher (ADR-0006).
 *
 * Lists the signed-in user's ACTIVE memberships and persists the
 * selection locally. The API re-validates every switch against the
 * caller's memberships, so a forged selection simply yields 403s.
 */
export function OrganizationSwitcher() {
  const queryClient = useQueryClient();
  const activeOrganizationId = useActiveOrganizationId();
  const me = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiClient.users.me(),
  });

  const memberships: MembershipSummary[] = (me.data?.memberships ?? []).filter(
    (membership) => membership.status === "ACTIVE",
  );

  const selected =
    memberships.find(
      (membership) => membership.organizationId === activeOrganizationId,
    ) ??
    memberships[0] ??
    null;

  // Keep the stored selection valid: default to the first membership
  // and drop selections the user no longer belongs to.
  useEffect(() => {
    if (selected && selected.organizationId !== activeOrganizationId) {
      setActiveOrganizationId(selected.organizationId);
    }
    if (!selected && activeOrganizationId !== null) {
      setActiveOrganizationId(null);
    }
  }, [selected, activeOrganizationId]);

  if (me.isPending || me.isError) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      {memberships.length === 0 ? (
        <span className="text-sm text-muted-foreground">No organization</span>
      ) : (
        <select
          aria-label="Active organization"
          className="h-8 rounded-md border bg-background px-2 text-sm"
          value={selected?.organizationId ?? ""}
          onChange={(event) => {
            setActiveOrganizationId(event.target.value);
            void queryClient.invalidateQueries();
          }}
        >
          {memberships.map((membership) => (
            <option
              key={membership.organizationId}
              value={membership.organizationId}
            >
              {membership.organizationName}
            </option>
          ))}
        </select>
      )}
      <Link
        href="/account/organizations/new"
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        + New
      </Link>
    </div>
  );
}
