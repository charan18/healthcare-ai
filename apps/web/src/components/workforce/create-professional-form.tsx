"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { EmploymentType } from "@hwp/types";
import { EMPLOYMENT_TYPES } from "@hwp/types";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

interface CreateProfessionalFormProps {
  onCreated: (professionalId: string) => void;
  onCancel: () => void;
}

export function CreateProfessionalForm({
  onCreated,
  onCancel,
}: CreateProfessionalFormProps) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [userId, setUserId] = useState("");
  const [professionId, setProfessionId] = useState("");
  const [specialtyId, setSpecialtyId] = useState("");
  const [employmentType, setEmploymentType] =
    useState<EmploymentType>("FULL_TIME");
  const [experienceYears, setExperienceYears] = useState("0");
  const [bio, setBio] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const members = useQuery({
    queryKey: ["members", organizationId],
    queryFn: () =>
      apiClient.members.list(organizationId as string, { pageSize: 100 }),
    enabled: organizationId !== null,
  });

  const professions = useQuery({
    queryKey: ["professions"],
    queryFn: () => apiClient.professions.list(),
  });

  const specialties = useQuery({
    queryKey: ["specialties"],
    queryFn: () => apiClient.specialties.list(),
  });

  const create = useMutation({
    mutationFn: () =>
      apiClient.professionals.create(organizationId as string, {
        userId,
        professionId,
        specialtyId: specialtyId || undefined,
        employmentType,
        experienceYears: parseInt(experienceYears, 10) || 0,
        bio: bio || undefined,
      }),
    onSuccess: (professional) => {
      void queryClient.invalidateQueries({
        queryKey: ["professionals", organizationId],
      });
      onCreated(professional.id);
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not create professional profile.",
      );
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    create.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>New Professional Profile</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cp-user">Organization Member</Label>
              <select
                id="cp-user"
                required
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              >
                <option value="">Select a member…</option>
                {members.data?.items.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.firstName} {member.lastName} ({member.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-profession">Profession</Label>
              <select
                id="cp-profession"
                required
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={professionId}
                onChange={(e) => setProfessionId(e.target.value)}
              >
                <option value="">Select a profession…</option>
                {professions.data
                  ?.filter((p) => p.isActive)
                  .map((profession) => (
                    <option key={profession.id} value={profession.id}>
                      {profession.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-specialty">Specialty (optional)</Label>
              <select
                id="cp-specialty"
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={specialtyId}
                onChange={(e) => setSpecialtyId(e.target.value)}
              >
                <option value="">None</option>
                {specialties.data
                  ?.filter((s) => s.isActive)
                  .map((specialty) => (
                    <option key={specialty.id} value={specialty.id}>
                      {specialty.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-employment">Employment Type</Label>
              <select
                id="cp-employment"
                required
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={employmentType}
                onChange={(e) =>
                  setEmploymentType(e.target.value as EmploymentType)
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
              <Label htmlFor="cp-experience">Experience (years)</Label>
              <Input
                id="cp-experience"
                type="number"
                min="0"
                max="60"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-bio">Bio (optional)</Label>
            <textarea
              id="cp-bio"
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Brief professional biography…"
            />
          </div>

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create Profile"}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
