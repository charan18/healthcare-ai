"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type {
  EmploymentType,
  ProfessionalStatus,
  UpdateHealthcareProfessionalInput,
} from "@hwp/types";
import { EMPLOYMENT_TYPES, PROFESSIONAL_STATUSES } from "@hwp/types";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";
import { RegistrationSection } from "./registration-section";
import { CredentialSection } from "./credential-section";
import { SkillSection } from "./skill-section";
import { DocumentSection } from "./document-section";
import { AvailabilitySection } from "./availability-section";
import { VerificationSection } from "./verification-section";

const VERIFICATION_BADGE: Record<string, string> = {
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

type Tab =
  | "overview"
  | "registrations"
  | "credentials"
  | "skills"
  | "documents"
  | "availability"
  | "verification";

const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "registrations", label: "Registrations" },
  { key: "credentials", label: "Credentials" },
  { key: "skills", label: "Skills" },
  { key: "documents", label: "Documents" },
  { key: "availability", label: "Availability" },
  { key: "verification", label: "Verification" },
];

interface Props {
  professionalId: string;
}

export function ProfessionalProfile({ professionalId }: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [draftProfessionId, setDraftProfessionId] = useState("");
  const [draftSpecialtyId, setDraftSpecialtyId] = useState("");
  const [draftEmploymentType, setDraftEmploymentType] =
    useState<EmploymentType>("FULL_TIME");
  const [draftExperienceYears, setDraftExperienceYears] = useState("0");
  const [draftBio, setDraftBio] = useState("");
  const [draftStatus, setDraftStatus] = useState<ProfessionalStatus>("ACTIVE");

  const me = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiClient.users.me(),
  });
  const permissions = new Set(me.data?.permissions ?? []);

  const canUpdate =
    permissions.has("workforce.update") || permissions.has("workforce.self");
  const canManageRecords =
    permissions.has("workforce.update") || permissions.has("workforce.self");
  const canVerify = permissions.has("workforce.verify");
  const canSubmitVerification =
    permissions.has("workforce.verify") || permissions.has("workforce.self");

  const professions = useQuery({
    queryKey: ["professions"],
    queryFn: () => apiClient.professions.list(),
    enabled: editing,
  });

  const specialties = useQuery({
    queryKey: ["specialties"],
    queryFn: () => apiClient.specialties.list(),
    enabled: editing,
  });

  const professional = useQuery({
    queryKey: ["professionals", organizationId, professionalId],
    queryFn: () =>
      apiClient.professionals.getById(organizationId as string, professionalId),
    enabled: organizationId !== null,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["professionals", organizationId, professionalId],
    });

  const startEdit = () => {
    if (!professional.data) return;
    const p = professional.data;
    setDraftProfessionId(p.professionId);
    setDraftSpecialtyId(p.specialtyId ?? "");
    setDraftEmploymentType(p.employmentType);
    setDraftExperienceYears(p.experienceYears.toString());
    setDraftBio(p.bio ?? "");
    setDraftStatus(p.status);
    setEditing(true);
  };

  const update = useMutation({
    mutationFn: (input: UpdateHealthcareProfessionalInput) =>
      apiClient.professionals.update(
        organizationId as string,
        professionalId,
        input,
      ),
    onSuccess: () => {
      setEditing(false);
      setEditError(null);
      void invalidate();
    },
    onError: (error) => {
      setEditError(
        error instanceof ApiClientError
          ? error.message
          : "Could not update profile.",
      );
    },
  });

  const handleUpdate = (event: FormEvent) => {
    event.preventDefault();
    setEditError(null);
    update.mutate({
      professionId: draftProfessionId || undefined,
      specialtyId: draftSpecialtyId || null,
      employmentType: draftEmploymentType,
      experienceYears: parseInt(draftExperienceYears, 10) || 0,
      bio: draftBio || null,
      status: draftStatus,
    });
  };

  if (organizationId === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Select an organization to view this profile.
      </p>
    );
  }

  if (professional.isPending) {
    return <p className="text-sm text-muted-foreground">Loading profile…</p>;
  }

  if (professional.isError) {
    return (
      <p className="text-sm text-destructive">
        Could not load professional profile. It may not exist or you may lack
        permission.
      </p>
    );
  }

  const p = professional.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold">
            {p.firstName} {p.lastName}
          </h2>
          <p className="text-sm text-muted-foreground">{p.email}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">
              {p.professionName}
            </span>
            {p.specialtyName && (
              <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">
                {p.specialtyName}
              </span>
            )}
            <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">
              {p.employmentType.replace(/_/g, " ")}
            </span>
            <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">
              {p.status}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-medium ${VERIFICATION_BADGE[p.verificationStatus] ?? ""}`}
            >
              {p.verificationStatus.replace(/_/g, " ")}
            </span>
          </div>
        </div>
        {canUpdate && (
          <Button variant="outline" size="sm" onClick={startEdit}>
            Edit Profile
          </Button>
        )}
      </div>

      {/* Edit Form */}
      {editing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edit Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-profession">Profession</Label>
                  <select
                    id="edit-profession"
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    value={draftProfessionId}
                    onChange={(e) => setDraftProfessionId(e.target.value)}
                  >
                    <option value="">Unchanged</option>
                    {professions.data
                      ?.filter((pr) => pr.isActive)
                      .map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-specialty">Specialty</Label>
                  <select
                    id="edit-specialty"
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    value={draftSpecialtyId}
                    onChange={(e) => setDraftSpecialtyId(e.target.value)}
                  >
                    <option value="">None</option>
                    {specialties.data
                      ?.filter((s) => s.isActive)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-employment">Employment Type</Label>
                  <select
                    id="edit-employment"
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    value={draftEmploymentType}
                    onChange={(e) =>
                      setDraftEmploymentType(e.target.value as EmploymentType)
                    }
                  >
                    {EMPLOYMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-status">Status</Label>
                  <select
                    id="edit-status"
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    value={draftStatus}
                    onChange={(e) =>
                      setDraftStatus(e.target.value as ProfessionalStatus)
                    }
                  >
                    {PROFESSIONAL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-experience">Experience (years)</Label>
                  <Input
                    id="edit-experience"
                    type="number"
                    min="0"
                    max="60"
                    value={draftExperienceYears}
                    onChange={(e) => setDraftExperienceYears(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-bio">Bio</Label>
                <textarea
                  id="edit-bio"
                  rows={3}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                />
              </div>
              {editError && (
                <p className="text-sm text-destructive">{editError}</p>
              )}
              <div className="flex gap-2">
                <Button type="submit" disabled={update.isPending}>
                  {update.isPending ? "Saving…" : "Save Changes"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditing(false);
                    setEditError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <div>
        <div className="border-b">
          <nav
            className="-mb-px flex gap-1 overflow-x-auto"
            aria-label="Profile sections"
          >
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm transition-colors ${
                  activeTab === tab.key
                    ? "border-foreground font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-6">
          {activeTab === "overview" && (
            <div className="space-y-4">
              <dl className="grid gap-4 sm:grid-cols-2 text-sm">
                <div>
                  <dt className="text-muted-foreground">Experience</dt>
                  <dd className="font-medium">{p.experienceYears} year(s)</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Availability</dt>
                  <dd className="font-medium">
                    {p.availabilityStatus?.replace(/_/g, " ") ?? "Not set"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Credentials</dt>
                  <dd className="font-medium">{p.credentialCount}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Skills</dt>
                  <dd className="font-medium">{p.skillCount}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Registrations</dt>
                  <dd className="font-medium">{p.registrationCount}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Member since</dt>
                  <dd className="font-medium">
                    {new Date(p.createdAt).toLocaleDateString()}
                  </dd>
                </div>
                {p.bio && (
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Bio</dt>
                    <dd className="font-medium">{p.bio}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {activeTab === "registrations" && (
            <RegistrationSection
              professionalId={professionalId}
              canManage={canManageRecords}
            />
          )}

          {activeTab === "credentials" && (
            <CredentialSection
              professionalId={professionalId}
              canManage={canManageRecords}
            />
          )}

          {activeTab === "skills" && (
            <SkillSection
              professionalId={professionalId}
              canManage={canManageRecords}
            />
          )}

          {activeTab === "documents" && (
            <DocumentSection
              professionalId={professionalId}
              canManage={canManageRecords}
            />
          )}

          {activeTab === "availability" && (
            <AvailabilitySection
              professionalId={professionalId}
              canManage={canManageRecords}
            />
          )}

          {activeTab === "verification" && (
            <VerificationSection
              professional={p}
              canSubmit={canSubmitVerification}
              canVerify={canVerify}
            />
          )}
        </div>
      </div>
    </div>
  );
}
