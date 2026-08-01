"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";

import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";

/**
 * Live API health widget.
 *
 * Demonstrates the full vertical slice wired in Sprint 0:
 * web → @hwp/api-client (axios + TanStack Query) → GET /api/v1/health.
 */
export function HealthStatus() {
  const query = useQuery({
    queryKey: ["health"],
    queryFn: () => apiClient.health.check(),
    refetchInterval: 30_000,
  });

  const services = query.data ? Object.entries(query.data.details) : [];

  return (
    <div
      className="rounded-lg border bg-card p-6 text-card-foreground shadow-sm"
      aria-live="polite"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {query.isSuccess && query.data.status === "ok" ? (
            <CheckCircle2 className="h-6 w-6 text-green-500" aria-hidden />
          ) : (
            <XCircle className="h-6 w-6 text-destructive" aria-hidden />
          )}
          <div>
            <p className="font-semibold">
              {query.isLoading
                ? "Checking API…"
                : query.isSuccess && query.data.status === "ok"
                  ? "All systems operational"
                  : "API unreachable"}
            </p>
            <p className="text-sm text-muted-foreground">
              {query.dataUpdatedAt > 0
                ? `Last checked ${new Date(query.dataUpdatedAt).toLocaleTimeString()}`
                : "First check in progress"}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw
            className={query.isFetching ? "animate-spin" : undefined}
            aria-hidden
          />
          Refresh
        </Button>
      </div>

      {services.length > 0 && (
        <ul className="mt-6 divide-y">
          {services.map(([name, detail]) => (
            <li
              key={name}
              className="flex items-center justify-between py-3 text-sm"
            >
              <span className="capitalize">{name}</span>
              <span
                className={
                  detail.status === "up"
                    ? "font-medium text-green-600 dark:text-green-400"
                    : "font-medium text-destructive"
                }
              >
                {detail.status === "up" ? "Operational" : "Down"}
              </span>
            </li>
          ))}
        </ul>
      )}

      {query.isError && (
        <p className="mt-6 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          Could not reach the API. Verify it is running on{" "}
          <code className="font-mono">http://localhost:4000</code> (see README →
          Running locally).
        </p>
      )}
    </div>
  );
}
