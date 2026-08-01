import type { Metadata } from "next";

import { MembersTable } from "@/components/auth/members-table";

export const metadata: Metadata = {
  title: "Members",
};

export default function MembersPage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-bold tracking-tight">Members</h1>
        <p className="mt-2 text-muted-foreground">
          Memberships, invitations and roles of the active organization. Visible
          because you hold the member.read permission.
        </p>
        <div className="mt-8">
          <MembersTable />
        </div>
      </div>
    </div>
  );
}
