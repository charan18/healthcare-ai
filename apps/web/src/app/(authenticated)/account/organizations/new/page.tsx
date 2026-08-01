import type { Metadata } from "next";

import { CreateOrganizationForm } from "@/components/auth/create-organization-form";

export const metadata: Metadata = {
  title: "New organization",
};

export default function NewOrganizationPage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-xl">
        <CreateOrganizationForm />
      </div>
    </div>
  );
}
