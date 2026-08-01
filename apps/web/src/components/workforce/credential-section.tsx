"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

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

interface Props {
  professionalId: string;
  canManage: boolean;
}

export function CredentialSection({ professionalId, canManage }: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [showAdd, setShowAdd] = useState(false);
  const [credentialId, setCredentialId] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const catalog = useQuery({
    queryKey: ["credentials"],
    queryFn: () => apiClient.credentials.list(),
  });

  const credentials = useQuery({
    queryKey: ["professionals", organizationId, professionalId, "credentials"],
    queryFn: () =>
      apiClient.professionals.listCredentials(
        organizationId as string,
        professionalId,
      ),
    enabled: organizationId !== null,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: [
        "professionals",
        organizationId,
        professionalId,
        "credentials",
      ],
    });

  const add = useMutation({
    mutationFn: () =>
      apiClient.professionals.addCredential(
        organizationId as string,
        professionalId,
        {
          credentialId,
          issuedAt: issuedAt || undefined,
          expiresAt: expiresAt || undefined,
        },
      ),
    onSuccess: () => {
      setShowAdd(false);
      setCredentialId("");
      setIssuedAt("");
      setExpiresAt("");
      setFormError(null);
      void invalidate();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not add credential.",
      );
    },
  });

  const remove = useMutation({
    mutationFn: (credentialLinkId: string) =>
      apiClient.professionals.removeCredential(
        organizationId as string,
        professionalId,
        credentialLinkId,
      ),
    onSuccess: () => void invalidate(),
  });

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    add.mutate();
  };

  return (
    <div className="space-y-4">
      {credentials.isPending && (
        <p className="text-sm text-muted-foreground">Loading credentials…</p>
      )}
      {credentials.isError && (
        <p className="text-sm text-destructive">Could not load credentials.</p>
      )}

      {credentials.data && credentials.data.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No credentials recorded.
        </p>
      )}

      {credentials.data && credentials.data.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-4 font-medium">Credential</th>
                  <th className="p-4 font-medium">Issued</th>
                  <th className="p-4 font-medium">Expires</th>
                  <th className="p-4 font-medium">Status</th>
                  {canManage && <th className="p-4 font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {credentials.data.map((cred) => (
                  <tr key={cred.id} className="border-b last:border-0">
                    <td className="p-4">
                      <div className="font-medium">{cred.credentialName}</div>
                      <div className="text-xs text-muted-foreground">
                        {cred.credentialKey}
                      </div>
                    </td>
                    <td className="p-4">{cred.issuedAt ?? "—"}</td>
                    <td className="p-4">{cred.expiresAt ?? "—"}</td>
                    <td className="p-4">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${VERIFICATION_BADGE[cred.verificationStatus] ?? ""}`}
                      >
                        {cred.verificationStatus.replace(/_/g, " ")}
                      </span>
                    </td>
                    {canManage && (
                      <td className="p-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={remove.isPending}
                          onClick={() => remove.mutate(cred.id)}
                        >
                          Remove
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {canManage && !showAdd && (
        <Button variant="outline" size="sm" onClick={() => setShowAdd(true)}>
          Add Credential
        </Button>
      )}

      {canManage && showAdd && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Credential</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="cred-select">Credential</Label>
                  <select
                    id="cred-select"
                    required
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    value={credentialId}
                    onChange={(e) => setCredentialId(e.target.value)}
                  >
                    <option value="">Select credential…</option>
                    {catalog.data
                      ?.filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.category ? ` — ${c.category}` : ""}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cred-issued">Issued At (optional)</Label>
                  <Input
                    id="cred-issued"
                    type="date"
                    value={issuedAt}
                    onChange={(e) => setIssuedAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cred-expires">Expires At (optional)</Label>
                  <Input
                    id="cred-expires"
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                  />
                </div>
              </div>
              {formError && (
                <p className="text-sm text-destructive">{formError}</p>
              )}
              <div className="flex gap-2">
                <Button type="submit" disabled={add.isPending}>
                  {add.isPending ? "Adding…" : "Add"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowAdd(false);
                    setFormError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
