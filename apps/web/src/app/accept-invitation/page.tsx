import { Suspense } from "react";
import type { Metadata } from "next";

import { AcceptInvitation } from "@/components/auth/accept-invitation";

export const metadata: Metadata = {
  title: "Accept invitation",
};

export default function AcceptInvitationPage() {
  return (
    <div className="container py-16">
      <div className="mx-auto max-w-lg">
        <Suspense
          fallback={<p className="text-sm text-muted-foreground">Loading…</p>}
        >
          <AcceptInvitation />
        </Suspense>
      </div>
    </div>
  );
}
