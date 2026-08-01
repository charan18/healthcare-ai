"use client";

import { useSyncExternalStore } from "react";

/**
 * Active-organization store (ADR-0006).
 *
 * The selection is a *context selector*, never a credential: the API
 * re-validates the organization against the caller's memberships on
 * every request (x-organization-id). Persisted locally so a reload
 * keeps the user's working organization.
 */
const STORAGE_KEY = "hwp:active-organization";
const listeners = new Set<() => void>();

function readStored(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(STORAGE_KEY);
}

export function getActiveOrganizationId(): string | null {
  return readStored();
}

export function setActiveOrganizationId(organizationId: string | null): void {
  if (typeof window === "undefined") {
    return;
  }
  if (organizationId === null) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, organizationId);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Reactive active-organization id (null when none selected). */
export function useActiveOrganizationId(): string | null {
  return useSyncExternalStore(subscribe, readStored, () => null);
}
