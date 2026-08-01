"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

export function WorkforceDashboard() {
  const organizationId = useActiveOrganizationId();

  const professionals = useQuery({
    queryKey: ["professionals", organizationId, "list"],
    queryFn: () =>
      apiClient.professionals.list(organizationId as string, { pageSize: 1 }),
    enabled: organizationId !== null,
  });

  const verified = useQuery({
    queryKey: ["professionals", organizationId, "verified"],
    queryFn: () =>
      apiClient.professionals.list(organizationId as string, {
        verificationStatus: "VERIFIED",
        pageSize: 1,
      }),
    enabled: organizationId !== null,
  });

  const pending = useQuery({
    queryKey: ["professionals", organizationId, "submitted"],
    queryFn: () =>
      apiClient.professionals.list(organizationId as string, {
        verificationStatus: "SUBMITTED",
        pageSize: 1,
      }),
    enabled: organizationId !== null,
  });

  const available = useQuery({
    queryKey: ["professionals", organizationId, "available"],
    queryFn: () =>
      apiClient.professionals.list(organizationId as string, {
        availabilityStatus: "AVAILABLE",
        pageSize: 1,
      }),
    enabled: organizationId !== null,
  });

  if (organizationId === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Select an organization to view the workforce dashboard.
      </p>
    );
  }

  const stats = [
    {
      label: "Total Professionals",
      value: professionals.data?.total,
      isPending: professionals.isPending,
    },
    {
      label: "Verified",
      value: verified.data?.total,
      isPending: verified.isPending,
    },
    {
      label: "Pending Review",
      value: pending.data?.total,
      isPending: pending.isPending,
    },
    {
      label: "Available",
      value: available.data?.total,
      isPending: available.isPending,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">
                {stat.isPending ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  (stat.value ?? 0)
                )}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Professionals</CardTitle>
            <CardDescription>
              Browse and manage healthcare professional profiles.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/workforce/professionals"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              View all professionals
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profession Catalog</CardTitle>
            <CardDescription>
              Professions, specialties, and registration authorities.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Managed via API — catalog admin coming in a future sprint.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Credential &amp; Skill Catalog
            </CardTitle>
            <CardDescription>
              Shared credentials and skills across the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Managed via API — catalog admin coming in a future sprint.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
