"use client";

import { createApiClient, type ApiClient } from "@hwp/api-client";

import { getActiveOrganizationId } from "@/lib/organization";

/**
 * Access tokens come from the Auth0 SDK's session route, which
 * transparently refreshes them (rolling session and refresh-token
 * rotation are owned by Auth0 — never by this application). The API
 * stays client-agnostic: it only ever sees a Bearer token, identical
 * to what a React Native client would send.
 */
async function getAccessToken(): Promise<string | null> {
  const response = await fetch("/auth/access-token", { cache: "no-store" });
  if (!response.ok) {
    return null;
  }
  const body = (await response.json()) as { accessToken?: string };
  return body.accessToken ?? null;
}

/**
 * Singleton API client for the web app.
 *
 * Reads the base URL from the public environment; falls back to the
 * local Docker Compose default so `next build` never depends on env.
 */
export const apiClient: ApiClient = createApiClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api",
  getAccessToken,
  // Context selector only — the API validates membership server-side.
  getOrganizationId: getActiveOrganizationId,
});
