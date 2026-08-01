"use client";

import { useQuery } from "@tanstack/react-query";

import { Card, CardContent } from "@/components/ui/card";
import { apiClient } from "@/lib/api";

/** Organization-scoped user list (requires user.read, enforced server-side). */
export function UsersTable() {
  const users = useQuery({
    queryKey: ["users", "list"],
    queryFn: () => apiClient.users.list({ page: 1, pageSize: 50 }),
  });

  if (users.isPending) {
    return <p className="text-sm text-muted-foreground">Loading users…</p>;
  }

  if (users.isError) {
    return (
      <p className="text-sm text-destructive">
        Could not load users. You may not have permission to view them.
      </p>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="p-4 font-medium">Name</th>
              <th className="p-4 font-medium">Email</th>
              <th className="p-4 font-medium">Roles</th>
              <th className="p-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {users.data.items.map((user) => (
              <tr key={user.id} className="border-b last:border-0">
                <td className="p-4 font-medium">
                  {user.firstName} {user.lastName}
                </td>
                <td className="p-4">{user.email}</td>
                <td className="p-4">{user.roles.join(", ")}</td>
                <td className="p-4">{user.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="p-4 text-xs text-muted-foreground">
          {users.data.total} account(s) in the active organization
        </p>
      </CardContent>
    </Card>
  );
}
