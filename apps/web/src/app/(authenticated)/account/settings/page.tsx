import type { Metadata } from "next";

import { OrganizationSettingsForm } from "@/components/auth/organization-settings-form";

export const metadata: Metadata = {
  title: "Organization settings",
};

export default function OrganizationSettingsPage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold tracking-tight">
          Organization settings
        </h1>
        <p className="mt-2 text-muted-foreground">
          Operational configuration of the active organization. Visible because
          you hold the organization.settings.read permission; changes require
          organization.settings.update.
        </p>
        <div className="mt-8">
          <OrganizationSettingsForm />
        </div>
      </div>
    </div>
  );
}
