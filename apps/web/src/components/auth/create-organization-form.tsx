"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ApiClientError } from "@hwp/api-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { setActiveOrganizationId } from "@/lib/organization";

/**
 * Found an organization (ADR-0006/ADR-0007). Any authenticated user may
 * (subject to the platform's self-service policy); the founder becomes
 * its first Hospital Admin and the context switches to the new
 * organization immediately. Operational configuration (timezone,
 * currency, …) lives in the organization settings.
 */
export function CreateOrganizationForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      apiClient.organizations.create({
        name,
        slug,
        ...(registrationNumber ? { registrationNumber } : {}),
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
        ...(address ? { address } : {}),
      }),
    onSuccess: async (organization) => {
      setActiveOrganizationId(organization.id);
      await queryClient.invalidateQueries();
      router.push("/account");
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not create the organization.",
      );
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    create.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Found an organization</CardTitle>
        <CardDescription>
          You become its first Hospital Admin. The slug is the permanent,
          URL-safe identifier.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="org-name">Name</Label>
            <Input
              id="org-name"
              required
              minLength={2}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="City General Hospital"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-slug">Slug</Label>
            <Input
              id="org-slug"
              required
              minLength={2}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Lowercase letters, numbers and single hyphens"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder="city-general-hospital"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-registration">
              Registration number (optional)
            </Label>
            <Input
              id="org-registration"
              value={registrationNumber}
              onChange={(event) => setRegistrationNumber(event.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="org-email">Email (optional)</Label>
              <Input
                id="org-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-phone">Phone (optional)</Label>
              <Input
                id="org-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-address">Address (optional)</Label>
            <Input
              id="org-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </div>
          {formError && <p className="text-sm text-destructive">{formError}</p>}
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create organization"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
