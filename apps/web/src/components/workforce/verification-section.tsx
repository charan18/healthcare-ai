"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { PublicHealthcareProfessionalDetail } from "@hwp/types";
import { ApiClientError } from "@hwp/api-client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { useActiveOrganizationId } from "@/lib/organization";

const STATUS_DESCRIPTIONS: Record<string, string> = {
  DRAFT: "Profile is a draft. Submit for review when ready.",
  SUBMITTED: "Submitted for verification review.",
  UNDER_REVIEW: "Currently under review by the verification team.",
  VERIFIED: "Profile has been verified.",
  REJECTED: "Verification was rejected.",
  EXPIRED: "Verification has expired and must be re-submitted.",
};

interface Props {
  professional: PublicHealthcareProfessionalDetail;
  canSubmit: boolean;
  canVerify: boolean;
}

export function VerificationSection({
  professional,
  canSubmit,
  canVerify,
}: Props) {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["professionals", organizationId, professional.id],
    });

  const submit = useMutation({
    mutationFn: () =>
      apiClient.professionals.submitVerification(
        organizationId as string,
        professional.id,
      ),
    onSuccess: () => {
      setError(null);
      void invalidate();
    },
    onError: (err) => {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not submit for verification.",
      );
    },
  });

  const approve = useMutation({
    mutationFn: () =>
      apiClient.professionals.approveVerification(
        organizationId as string,
        professional.id,
      ),
    onSuccess: () => {
      setError(null);
      void invalidate();
    },
    onError: (err) => {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not approve verification.",
      );
    },
  });

  const reject = useMutation({
    mutationFn: () =>
      apiClient.professionals.rejectVerification(
        organizationId as string,
        professional.id,
        {
          reason: rejectReason,
        },
      ),
    onSuccess: () => {
      setShowRejectForm(false);
      setRejectReason("");
      setError(null);
      void invalidate();
    },
    onError: (err) => {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not reject verification.",
      );
    },
  });

  const handleReject = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    reject.mutate();
  };

  const { verificationStatus } = professional;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Verification Status</CardTitle>
          <CardDescription>
            {STATUS_DESCRIPTIONS[verificationStatus] ?? verificationStatus}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Current Status</dt>
              <dd className="font-medium">
                {verificationStatus.replace(/_/g, " ")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Professional Status</dt>
              <dd className="font-medium">{professional.status}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {canSubmit &&
          (verificationStatus === "DRAFT" ||
            verificationStatus === "REJECTED" ||
            verificationStatus === "EXPIRED") && (
            <Button onClick={() => submit.mutate()} disabled={submit.isPending}>
              {submit.isPending ? "Submitting…" : "Submit for Verification"}
            </Button>
          )}

        {canVerify &&
          (verificationStatus === "SUBMITTED" ||
            verificationStatus === "UNDER_REVIEW") && (
            <>
              <Button
                onClick={() => approve.mutate()}
                disabled={approve.isPending}
              >
                {approve.isPending ? "Approving…" : "Approve"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowRejectForm(true)}
                disabled={reject.isPending}
              >
                Reject
              </Button>
            </>
          )}
      </div>

      {showRejectForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rejection Reason</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReject} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reject-reason">Reason</Label>
                <textarea
                  id="reject-reason"
                  required
                  rows={3}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Explain why the verification is being rejected…"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={reject.isPending}
                >
                  {reject.isPending ? "Rejecting…" : "Confirm Rejection"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setShowRejectForm(false);
                    setError(null);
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
