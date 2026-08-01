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

export function RegistrationSection({ professionalId, canManage }: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [showAdd, setShowAdd] = useState(false);
  const [authorityId, setAuthorityId] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const authorities = useQuery({
    queryKey: ["registrationAuthorities"],
    queryFn: () => apiClient.registrationAuthorities.list(),
  });

  const registrations = useQuery({
    queryKey: [
      "professionals",
      organizationId,
      professionalId,
      "registrations",
    ],
    queryFn: () =>
      apiClient.professionals.listRegistrations(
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
        "registrations",
      ],
    });

  const add = useMutation({
    mutationFn: () =>
      apiClient.professionals.addRegistration(
        organizationId as string,
        professionalId,
        {
          authorityId,
          registrationNumber,
          issueDate,
          expiryDate: expiryDate || undefined,
        },
      ),
    onSuccess: () => {
      setShowAdd(false);
      setAuthorityId("");
      setRegistrationNumber("");
      setIssueDate("");
      setExpiryDate("");
      setFormError(null);
      void invalidate();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not add registration.",
      );
    },
  });

  const approve = useMutation({
    mutationFn: (registrationId: string) =>
      apiClient.professionals.approveRegistration(
        organizationId as string,
        professionalId,
        registrationId,
      ),
    onSuccess: () => void invalidate(),
  });

  const reject = useMutation({
    mutationFn: (registrationId: string) =>
      apiClient.professionals.rejectRegistration(
        organizationId as string,
        professionalId,
        registrationId,
      ),
    onSuccess: () => void invalidate(),
  });

  const remove = useMutation({
    mutationFn: (registrationId: string) =>
      apiClient.professionals.removeRegistration(
        organizationId as string,
        professionalId,
        registrationId,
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
      {registrations.isPending && (
        <p className="text-sm text-muted-foreground">Loading registrations…</p>
      )}
      {registrations.isError && (
        <p className="text-sm text-destructive">
          Could not load registrations.
        </p>
      )}

      {registrations.data && registrations.data.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No registrations recorded.
        </p>
      )}

      {registrations.data && registrations.data.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-4 font-medium">Authority</th>
                  <th className="p-4 font-medium">Number</th>
                  <th className="p-4 font-medium">Issued</th>
                  <th className="p-4 font-medium">Expires</th>
                  <th className="p-4 font-medium">Status</th>
                  {canManage && <th className="p-4 font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {registrations.data.map((reg) => (
                  <tr key={reg.id} className="border-b last:border-0">
                    <td className="p-4">{reg.authorityName}</td>
                    <td className="p-4 font-mono text-xs">
                      {reg.registrationNumber}
                    </td>
                    <td className="p-4">{reg.issueDate}</td>
                    <td className="p-4">{reg.expiryDate ?? "—"}</td>
                    <td className="p-4">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${VERIFICATION_BADGE[reg.verificationStatus] ?? ""}`}
                      >
                        {reg.verificationStatus.replace(/_/g, " ")}
                      </span>
                    </td>
                    {canManage && (
                      <td className="p-4">
                        <div className="flex flex-wrap gap-2">
                          {reg.verificationStatus === "SUBMITTED" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={approve.isPending}
                                onClick={() => approve.mutate(reg.id)}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={reject.isPending}
                                onClick={() => reject.mutate(reg.id)}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={remove.isPending}
                            onClick={() => remove.mutate(reg.id)}
                          >
                            Remove
                          </Button>
                        </div>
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
          Add Registration
        </Button>
      )}

      {canManage && showAdd && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Registration</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-authority">Registration Authority</Label>
                  <select
                    id="reg-authority"
                    required
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    value={authorityId}
                    onChange={(e) => setAuthorityId(e.target.value)}
                  >
                    <option value="">Select authority…</option>
                    {authorities.data
                      ?.filter((a) => a.isActive)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                          {a.countryCode ? ` (${a.countryCode})` : ""}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-number">Registration Number</Label>
                  <Input
                    id="reg-number"
                    required
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="e.g. GMC-1234567"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-issue">Issue Date</Label>
                  <Input
                    id="reg-issue"
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-expiry">Expiry Date (optional)</Label>
                  <Input
                    id="reg-expiry"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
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
