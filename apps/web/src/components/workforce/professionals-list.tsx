"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type {
  AvailabilityStatus,
  EmploymentType,
  VerificationStatus,
} from "@hwp/types";
import {
  EMPLOYMENT_TYPES,
  VERIFICATION_STATUSES,
  AVAILABILITY_STATUSES,
} from "@hwp/types";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";
import { CreateProfessionalForm } from "./create-professional-form";

const STATUS_BADGE: Record<string, string> = {
  VERIFIED:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  SUBMITTED: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  UNDER_REVIEW:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  DRAFT: "bg-secondary text-secondary-foreground",
  EXPIRED:
    "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
};

export function ProfessionalsList() {
  const router = useRouter();
  const organizationId = useActiveOrganizationId();

  const [search, setSearch] = useState("");
  const [professionId, setProfessionId] = useState("");
  const [specialtyId, setSpecialtyId] = useState("");
  const [verificationStatus, setVerificationStatus] = useState<
    VerificationStatus | ""
  >("");
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">("");
  const [availabilityStatus, setAvailabilityStatus] = useState<
    AvailabilityStatus | ""
  >("");
  const [minExperience, setMinExperience] = useState("");
  const [page, setPage] = useState(1);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const professions = useQuery({
    queryKey: ["professions"],
    queryFn: () => apiClient.professions.list(),
  });

  const specialties = useQuery({
    queryKey: ["specialties"],
    queryFn: () => apiClient.specialties.list(),
  });

  const canRead = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiClient.users.me(),
  });
  const permissions = new Set(canRead.data?.permissions ?? []);

  const professionals = useQuery({
    queryKey: [
      "professionals",
      organizationId,
      "list",
      {
        search,
        professionId,
        specialtyId,
        verificationStatus,
        employmentType,
        availabilityStatus,
        minExperience,
        page,
      },
    ],
    queryFn: () =>
      apiClient.professionals.list(organizationId as string, {
        page,
        pageSize: 20,
        search: search || undefined,
        professionId: professionId || undefined,
        specialtyId: specialtyId || undefined,
        verificationStatus: (verificationStatus || undefined) as
          VerificationStatus | undefined,
        employmentType: (employmentType || undefined) as
          EmploymentType | undefined,
        availabilityStatus: (availabilityStatus || undefined) as
          AvailabilityStatus | undefined,
        minExperienceYears: minExperience
          ? parseInt(minExperience, 10)
          : undefined,
      }),
    enabled: organizationId !== null,
  });

  if (organizationId === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Select an organization to view professionals.
      </p>
    );
  }

  const resetFilters = () => {
    setSearch("");
    setProfessionId("");
    setSpecialtyId("");
    setVerificationStatus("");
    setEmploymentType("");
    setAvailabilityStatus("");
    setMinExperience("");
    setPage(1);
  };

  if (showCreateForm && permissions.has("workforce.create")) {
    return (
      <CreateProfessionalForm
        onCreated={(id) => {
          setShowCreateForm(false);
          router.push(`/workforce/professionals/${id}`);
        }}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Search name or email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-52"
          />
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={professionId}
            onChange={(e) => {
              setProfessionId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All professions</option>
            {professions.data
              ?.filter((p) => p.isActive)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={specialtyId}
            onChange={(e) => {
              setSpecialtyId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All specialties</option>
            {specialties.data
              ?.filter((s) => s.isActive)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={verificationStatus}
            onChange={(e) => {
              setVerificationStatus(e.target.value as VerificationStatus | "");
              setPage(1);
            }}
          >
            <option value="">All verification</option>
            {VERIFICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={employmentType}
            onChange={(e) => {
              setEmploymentType(e.target.value as EmploymentType | "");
              setPage(1);
            }}
          >
            <option value="">All employment</option>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={availabilityStatus}
            onChange={(e) => {
              setAvailabilityStatus(e.target.value as AvailabilityStatus | "");
              setPage(1);
            }}
          >
            <option value="">All availability</option>
            {AVAILABILITY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <Input
            placeholder="Min exp. (yrs)"
            type="number"
            min="0"
            value={minExperience}
            onChange={(e) => {
              setMinExperience(e.target.value);
              setPage(1);
            }}
            className="w-32"
          />
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Reset
          </Button>
        </div>

        {permissions.has("workforce.create") && (
          <Button onClick={() => setShowCreateForm(true)}>
            New Professional
          </Button>
        )}
      </div>

      {professionals.isPending && (
        <p className="text-sm text-muted-foreground">Loading professionals…</p>
      )}
      {professionals.isError && (
        <p className="text-sm text-destructive">
          Could not load professionals. You may not have permission.
        </p>
      )}

      {professionals.data && (
        <>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="p-4 font-medium">Name</th>
                      <th className="p-4 font-medium">Profession</th>
                      <th className="p-4 font-medium">Specialty</th>
                      <th className="p-4 font-medium">Employment</th>
                      <th className="p-4 font-medium">Exp.</th>
                      <th className="p-4 font-medium">Verification</th>
                      <th className="p-4 font-medium">Availability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {professionals.data.items.map((professional) => (
                      <tr
                        key={professional.id}
                        className="cursor-pointer border-b last:border-0 hover:bg-muted/50"
                        onClick={() =>
                          router.push(
                            `/workforce/professionals/${professional.id}`,
                          )
                        }
                      >
                        <td className="p-4 font-medium">
                          {professional.firstName} {professional.lastName}
                          <div className="text-xs font-normal text-muted-foreground">
                            {professional.email}
                          </div>
                        </td>
                        <td className="p-4">{professional.professionName}</td>
                        <td className="p-4">
                          {professional.specialtyName ?? (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="p-4">
                          {professional.employmentType.replace(/_/g, " ")}
                        </td>
                        <td className="p-4">{professional.experienceYears}y</td>
                        <td className="p-4">
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[professional.verificationStatus] ?? "bg-secondary text-secondary-foreground"}`}
                          >
                            {professional.verificationStatus.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="p-4">
                          {professional.availabilityStatus ? (
                            <span className="text-xs">
                              {professional.availabilityStatus.replace(
                                /_/g,
                                " ",
                              )}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
                <span>{professionals.data.total} professional(s)</span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page * 20 >= professionals.data.total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {professionals.data?.items.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No professionals match your filters.
        </p>
      )}
    </div>
  );
}
