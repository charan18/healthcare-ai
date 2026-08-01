import type { Metadata } from "next";

import { HealthStatus } from "@/components/health-status";

export const metadata: Metadata = {
  title: "System status",
};

export default function HealthPage() {
  return (
    <div className="container py-16">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold tracking-tight">System status</h1>
        <p className="mt-2 text-muted-foreground">
          Live view of the API and its backing services, sourced from{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 text-sm">
            GET /api/v1/health
          </code>
          .
        </p>
        <div className="mt-8">
          <HealthStatus />
        </div>
      </div>
    </div>
  );
}
