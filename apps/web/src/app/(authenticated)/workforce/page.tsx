import type { Metadata } from "next";
import Link from "next/link";

import { WorkforceDashboard } from "@/components/workforce/workforce-dashboard";

export const metadata: Metadata = {
  title: "Workforce",
};

export default function WorkforcePage() {
  return (
    <div className="container py-10">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Workforce</h1>
            <p className="mt-1 text-muted-foreground">
              Overview of your organization&apos;s healthcare professionals.
            </p>
          </div>
          <Link
            href="/workforce/professionals"
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium transition-colors hover:bg-muted"
          >
            View Professionals
          </Link>
        </div>
        <div className="mt-8">
          <WorkforceDashboard />
        </div>
      </div>
    </div>
  );
}
