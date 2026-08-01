"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { PublicMember, RoleKey } from "@hwp/types";
import { ROLE_KEYS } from "@hwp/types";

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
import { ApiClientError } from "@hwp/api-client";
import { useActiveOrganizationId } from "@/lib/organization";

const INVITABLE_ROLES: RoleKey[] = [
  ROLE_KEYS.HOSPITAL_ADMIN,
  ROLE_KEYS.SCHEDULER,
  ROLE_KEYS.DEPARTMENT_MANAGER,
  ROLE_KEYS.HEALTHCARE_PROFESSIONAL,
  ROLE_KEYS.READ_ONLY,
];

/**
 * Member administration for the active organization (ADR-0006/ADR-0007).
 * A membership can hold several roles — effective permissions are their
 * union. Invitations return the token exactly once — it is shared with
 * the invitee out-of-band (e-mail delivery arrives with the
 * notifications sprint).
 */
export function MembersTable() {
  const queryClient = useQueryClient();
  const organizationId = useActiveOrganizationId();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RoleKey>(
    ROLE_KEYS.HEALTHCARE_PROFESSIONAL,
  );
  const [invitationLink, setInvitationLink] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingMembershipId, setEditingMembershipId] = useState<string | null>(
    null,
  );
  const [draftRoles, setDraftRoles] = useState<RoleKey[]>([]);

  const members = useQuery({
    queryKey: ["members", organizationId],
    queryFn: () =>
      apiClient.members.list(organizationId as string, {
        page: 1,
        pageSize: 50,
      }),
    enabled: organizationId !== null,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["members", organizationId] });

  const invite = useMutation({
    mutationFn: () =>
      apiClient.members.invite(organizationId as string, {
        email: inviteEmail,
        role: inviteRole,
      }),
    onSuccess: (invitation) => {
      setInvitationLink(invitation.acceptUrl);
      setInviteEmail("");
      setFormError(null);
      void refresh();
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : "Could not create the invitation.",
      );
    },
  });

  const rolesChange = useMutation({
    mutationFn: ({
      membershipId,
      roles,
    }: {
      membershipId: string;
      roles: RoleKey[];
    }) =>
      apiClient.members.setRoles(organizationId as string, membershipId, roles),
    onSuccess: () => {
      setEditingMembershipId(null);
      void refresh();
    },
  });

  const statusChange = useMutation({
    mutationFn: ({
      membershipId,
      action,
    }: {
      membershipId: string;
      action: "deactivate" | "reactivate";
    }) =>
      action === "deactivate"
        ? apiClient.members.deactivate(organizationId as string, membershipId)
        : apiClient.members.reactivate(organizationId as string, membershipId),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (membershipId: string) =>
      apiClient.members.remove(organizationId as string, membershipId),
    onSuccess: refresh,
  });

  if (organizationId === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Select or found an organization to manage its members.
      </p>
    );
  }

  const submitInvite = (event: FormEvent) => {
    event.preventDefault();
    setInvitationLink(null);
    invite.mutate();
  };

  const startEditRoles = (member: PublicMember) => {
    setEditingMembershipId(member.membershipId);
    setDraftRoles(member.roles);
  };

  const toggleDraftRole = (role: RoleKey) => {
    setDraftRoles((current) =>
      current.includes(role)
        ? current.filter((entry) => entry !== role)
        : [...current, role],
    );
  };

  const rolesCell = (member: PublicMember) => {
    if (editingMembershipId === member.membershipId) {
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {INVITABLE_ROLES.map((role) => (
              <label key={role} className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={draftRoles.includes(role)}
                  onChange={() => toggleDraftRole(role)}
                />
                {role.replaceAll("_", " ")}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={draftRoles.length === 0 || rolesChange.isPending}
              onClick={() =>
                rolesChange.mutate({
                  membershipId: member.membershipId,
                  roles: draftRoles,
                })
              }
            >
              Save roles
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditingMembershipId(null)}
            >
              Cancel
            </Button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {member.roles.map((role) => (
          <span
            key={role}
            className="rounded-md bg-secondary px-2 py-0.5 text-xs"
          >
            {role.replaceAll("_", " ")}
          </span>
        ))}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => startEditRoles(member)}
        >
          Edit
        </Button>
      </div>
    );
  };

  const memberActions = (member: PublicMember) => (
    <div className="flex flex-wrap items-center gap-2">
      {member.status === "ACTIVE" && (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            statusChange.mutate({
              membershipId: member.membershipId,
              action: "deactivate",
            })
          }
        >
          Suspend
        </Button>
      )}
      {member.status === "SUSPENDED" && (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            statusChange.mutate({
              membershipId: member.membershipId,
              action: "reactivate",
            })
          }
        >
          Reactivate
        </Button>
      )}
      <Button
        variant="outline"
        size="sm"
        onClick={() => remove.mutate(member.membershipId)}
      >
        Remove
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Invite a member</CardTitle>
          <CardDescription>
            The invitation link is shown once — share it with the invitee. No
            e-mail is sent yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={submitInvite}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="colleague@hospital.example"
                className="w-72"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <select
                id="invite-role"
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={inviteRole}
                onChange={(event) =>
                  setInviteRole(event.target.value as RoleKey)
                }
              >
                {INVITABLE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" disabled={invite.isPending}>
              {invite.isPending ? "Inviting…" : "Invite"}
            </Button>
          </form>
          {formError && (
            <p className="mt-3 text-sm text-destructive">{formError}</p>
          )}
          {invitationLink && (
            <p className="mt-3 break-all rounded-md bg-secondary p-3 text-xs">
              Invitation link (shown once): {invitationLink}
            </p>
          )}
        </CardContent>
      </Card>

      {members.isPending && (
        <p className="text-sm text-muted-foreground">Loading members…</p>
      )}
      {members.isError && (
        <p className="text-sm text-destructive">
          Could not load members. You may not have permission to view them.
        </p>
      )}
      {members.data && (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-4 font-medium">Name</th>
                  <th className="p-4 font-medium">Email</th>
                  <th className="p-4 font-medium">Roles</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.data.items.map((member) => (
                  <tr
                    key={member.membershipId}
                    className="border-b last:border-0"
                  >
                    <td className="p-4 font-medium">
                      {member.firstName} {member.lastName}
                    </td>
                    <td className="p-4">{member.email}</td>
                    <td className="p-4">{rolesCell(member)}</td>
                    <td className="p-4">{member.status}</td>
                    <td className="p-4">{memberActions(member)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="p-4 text-xs text-muted-foreground">
              {members.data.total} member(s) in this organization
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
