import type { Metadata } from "next";

import { AccountProfile } from "@/components/auth/account-profile";

export const metadata: Metadata = {
  title: "Account",
};

export default function AccountPage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-2xl space-y-8">
        <AccountProfile />
        <p className="text-center text-sm text-muted-foreground">
          Password and sign-in settings are managed by your identity provider.
        </p>
      </div>
    </div>
  );
}
