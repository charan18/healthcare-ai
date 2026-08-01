"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0/client";

import { ApiClientError } from "@hwp/api-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiClient } from "@/lib/api";
import { setActiveOrganizationId } from "@/lib/organization";

/**
 * Invitation acceptance (ADR-0006).
 *
 * The preview is public (the 256-bit token is the bearer secret), so
 * invitees see what they are joining before signing in. Acceptance
 * requires a session whose email matches the invited address.
 */
export function AcceptInvitation() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { user, isLoading: userLoading } = useUser();

  const preview = useQuery({
    queryKey: ["invitation", "preview", token],
    queryFn: () => apiClient.invitations.preview(token),
    enabled: token.length === 64,
    retry: false,
  });

  const accept = useMutation({
    mutationFn: () => apiClient.invitations.accept(token),
    onSuccess: async (result) => {
      setActiveOrganizationId(result.organizationId);
      router.push("/account");
    },
  });

  if (token.length !== 64) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Invalid invitation link</CardTitle>
          <CardDescription>
            The link is malformed — ask your administrator to re-invite you.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (preview.isPending) {
    return (
      <p className="text-sm text-muted-foreground">Checking the invitation…</p>
    );
  }

  if (preview.isError) {
    const message =
      preview.error instanceof ApiClientError && preview.error.status === 410
        ? "This invitation has expired — ask your administrator to invite you again."
        : "This invitation is invalid or has already been used.";
    return (
      <Card>
        <CardHeader>
          <CardTitle>Invitation unavailable</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const details = preview.data;
  const loginUrl = `/auth/login?returnTo=${encodeURIComponent(`/accept-invitation?token=${token}`)}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Join {details.organizationName}</CardTitle>
        <CardDescription>
          You were invited as{" "}
          <strong>{details.role.replaceAll("_", " ")}</strong> with the email{" "}
          <strong>{details.email}</strong>. The invitation expires on{" "}
          {new Date(details.expiresAt).toLocaleString()}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {userLoading ? (
          <p className="text-sm text-muted-foreground">
            Checking your session…
          </p>
        ) : user ? (
          <>
            <Button onClick={() => accept.mutate()} disabled={accept.isPending}>
              {accept.isPending
                ? "Accepting…"
                : `Accept invitation as ${details.email}`}
            </Button>
            {accept.isError && (
              <p className="text-sm text-destructive">
                {accept.error instanceof ApiClientError
                  ? accept.error.message
                  : "Could not accept the invitation."}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Sign in (or create an account) with the invited email address to
              accept.
            </p>
            <Button asChild>
              <a href={loginUrl}>Sign in to accept</a>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
