import type { Metadata } from "next";
import Link from "next/link";

import { ProfessionalsList } from "@/components/workforce/professionals-list";

export const metadata: Metadata = {
  title: "Professionals",
};

export default function ProfessionalsPage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/workforce"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Workforce
          </Link>
          <span className="text-muted-foreground">/</span>
          <span className="text-sm font-medium">Professionals</span>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">
          Professionals
        </h1>
        <p className="mt-1 text-muted-foreground">
          Search and manage healthcare professional profiles in this
          organization.
        </p>
        <div className="mt-8">
          <ProfessionalsList />
        </div>
      </div>
    </div>
  );
}
