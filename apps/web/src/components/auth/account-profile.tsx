"use client";

import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiClient } from "@/lib/api";

/**
 * Profile of the signed-in user. Authentication is owned by Auth0 —
 * sign-out ends the Auth0 session (and the API sees no state to revoke).
 */
export function AccountProfile() {
  const me = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiClient.users.me(),
  });

  if (me.isPending) {
    return <p className="text-sm text-muted-foreground">Loading profile…</p>;
  }

  if (me.isError || !me.data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Profile unavailable</CardTitle>
          <CardDescription>
            Your sign-in worked, but no platform account is linked to it yet —
            contact your administrator.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <a href="/auth/logout">Sign out</a>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const user = me.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {user.firstName} {user.lastName}
        </CardTitle>
        <CardDescription>{user.email}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-medium">{user.status}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Roles</dt>
            <dd className="font-medium">{user.roles.join(", ") || "—"}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">Permissions</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {user.permissions.map((permission) => (
                <span
                  key={permission}
                  className="rounded-md bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
                >
                  {permission}
                </span>
              ))}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">Organizations</dt>
            <dd className="mt-1 space-y-1">
              {user.memberships.length === 0 && (
                <span className="text-sm">—</span>
              )}
              {user.memberships.map((membership) => (
                <div
                  key={membership.membershipId}
                  className="flex items-center gap-2 text-sm"
                >
                  <span className="font-medium">
                    {membership.organizationName}
                  </span>
                  {membership.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-md bg-secondary px-2 py-0.5 text-xs"
                    >
                      {role.replaceAll("_", " ")}
                    </span>
                  ))}
                  <span className="text-xs text-muted-foreground">
                    {membership.status}
                  </span>
                </div>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last sign-in</dt>
            <dd className="font-medium">
              {user.lastLoginAt
                ? new Date(user.lastLoginAt).toLocaleString()
                : "—"}
            </dd>
          </div>
        </dl>
        <Button asChild variant="outline">
          <a href="/auth/logout">Sign out</a>
        </Button>
      </CardContent>
    </Card>
  );
}
