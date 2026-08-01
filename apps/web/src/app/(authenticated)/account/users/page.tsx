import type { Metadata } from "next";

import { UsersTable } from "@/components/auth/users-table";

export const metadata: Metadata = {
  title: "Users",
};

export default function UsersPage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="mt-2 text-muted-foreground">
          Accounts in the active organization. Visible because you hold the
          user.read permission.
        </p>
        <div className="mt-8">
          <UsersTable />
        </div>
      </div>
    </div>
  );
}
