/**
 * Multi-tenant organization & RBAC e2e (ADR-0006).
 *
 * Covers the Sprint 3 acceptance criteria over the real guard chain:
 * organization CRUD, membership administration, the invitation
 * lifecycle (no e-mail), organization-context resolution via header and
 * route parameter — and above all tenant isolation: a Hospital Admin
 * of Hospital A must never reach Hospital B data.
 */
import type { Server } from "node:http";

import request from "supertest";

import {
  buildInMemoryPrisma,
  hashInvitationToken,
  type InMemoryPrisma,
} from "./support/in-memory-prisma";
import { addMembership, addOrganization, addUser } from "./support/seed-state";
import { buildTestApp, type TestApp } from "./support/test-app";

describe("Multi-tenant organizations & RBAC (e2e)", () => {
  let testApp: TestApp;
  let server: Server;
  let prisma: InMemoryPrisma;

  let orgAId: string;
  let orgBId: string;
  let adminAId: string;

  const bearer = (subject: string, email: string) =>
    testApp
      .sign({ email, email_verified: true }, { subject })
      .then((token) => `Bearer ${token}`);

  const asPlatform = () => bearer("auth0|platform", "root@blueorbit.example");
  const asAdminA = () => bearer("auth0|admin-a", "admin@citygeneral.example");
  const asAdminB = () => bearer("auth0|admin-b", "admin@riverside.example");
  const asHcpA = () => bearer("auth0|hcp-a", "nurse@citygeneral.example");
  const asDual = () => bearer("auth0|dual", "dual@example.com");

  beforeAll(async () => {
    prisma = buildInMemoryPrisma();

    const platform = addOrganization(prisma, {
      name: "Blue Orbit Innovation Labs",
      slug: "blue-orbit-platform",
    });
    const hospitalA = addOrganization(prisma, {
      name: "City General Hospital",
      slug: "city-general-hospital",
    });
    const hospitalB = addOrganization(prisma, {
      name: "Riverside Clinic",
      slug: "riverside-clinic",
    });
    orgAId = hospitalA.id;
    orgBId = hospitalB.id;

    const platformAdmin = addUser(prisma, {
      email: "root@blueorbit.example",
      auth0UserId: "auth0|platform",
    });
    addMembership(prisma, platformAdmin, platform, "PLATFORM_ADMIN");

    const adminA = addUser(prisma, {
      email: "admin@citygeneral.example",
      auth0UserId: "auth0|admin-a",
    });
    addMembership(prisma, adminA, hospitalA, "HOSPITAL_ADMIN");
    adminAId = adminA.id;

    const adminB = addUser(prisma, {
      email: "admin@riverside.example",
      auth0UserId: "auth0|admin-b",
    });
    addMembership(prisma, adminB, hospitalB, "HOSPITAL_ADMIN");

    const hcpA = addUser(prisma, {
      email: "nurse@citygeneral.example",
      auth0UserId: "auth0|hcp-a",
    });
    addMembership(prisma, hcpA, hospitalA, "HEALTHCARE_PROFESSIONAL");

    const readOnlyB = addUser(prisma, {
      email: "readonly@riverside.example",
      auth0UserId: "auth0|readonly-b",
    });
    addMembership(prisma, readOnlyB, hospitalB, "READ_ONLY");

    const dual = addUser(prisma, {
      email: "dual@example.com",
      auth0UserId: "auth0|dual",
    });
    addMembership(prisma, dual, hospitalA, "HOSPITAL_ADMIN", {
      joinedAt: new Date("2026-01-01T00:00:00Z"),
    });
    addMembership(prisma, dual, hospitalB, "SCHEDULER", {
      joinedAt: new Date("2026-02-01T00:00:00Z"),
    });

    testApp = await buildTestApp(prisma);
    server = testApp.server;
  });

  afterAll(async () => {
    await testApp?.close();
  });

  // ------------------------------------------------ organizations CRUD
  it("creates an organization and makes the founder its Hospital Admin", async () => {
    const created = await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asAdminA())
      .send({ name: "Sunrise Care", slug: "sunrise-care" })
      .expect(201);

    expect(created.body.data.slug).toBe("sunrise-care");

    const mine = await request(server)
      .get("/api/v1/organizations")
      .set("Authorization", await asAdminA())
      .expect(200);
    const slugs = (mine.body.data as { slug: string }[]).map(
      (entry) => entry.slug,
    );
    expect(slugs).toContain("city-general-hospital");
    expect(slugs).toContain("sunrise-care");

    // The founder immediately holds an admin context in the new org.
    await request(server)
      .get(`/api/v1/organizations/${created.body.data.id}`)
      .set("Authorization", await asAdminA())
      .expect(200);
  });

  it("rejects a duplicate slug", async () => {
    await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asAdminA())
      .send({ name: "Copycat", slug: "sunrise-care" })
      .expect(409);
  });

  it("validates the slug format", async () => {
    await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asAdminA())
      .send({ name: "Bad Slug", slug: "Not_A_Slug!" })
      .expect(400);
  });

  it("lists only the caller's own organizations", async () => {
    const response = await request(server)
      .get("/api/v1/organizations")
      .set("Authorization", await asAdminB())
      .expect(200);
    const slugs = (response.body.data as { slug: string }[]).map(
      (entry) => entry.slug,
    );
    expect(slugs).toEqual(["riverside-clinic"]);
  });

  it("restricts the platform directory to SYSTEM-scope access", async () => {
    await request(server)
      .get("/api/v1/organizations?scope=all")
      .set("Authorization", await asAdminA())
      .expect(403);

    const response = await request(server)
      .get("/api/v1/organizations?scope=all&pageSize=50")
      .set("Authorization", await asPlatform())
      .expect(200);
    expect(response.body.data.total).toBeGreaterThanOrEqual(3);
  });

  it("allows an organization admin to update their organization", async () => {
    const response = await request(server)
      .patch(`/api/v1/organizations/${orgAId}`)
      .set("Authorization", await asAdminA())
      .send({ name: "City General Hospital — North" })
      .expect(200);
    expect(response.body.data.name).toBe("City General Hospital — North");
  });

  it("forbids updates without organization.update and across organizations", async () => {
    await request(server)
      .patch(`/api/v1/organizations/${orgAId}`)
      .set("Authorization", await asHcpA())
      .send({ name: "Nope" })
      .expect(403);

    await request(server)
      .patch(`/api/v1/organizations/${orgBId}`)
      .set("Authorization", await asAdminA())
      .send({ name: "Hostile takeover" })
      .expect(403);
  });

  it("keeps organization.delete platform-only and removes access afterwards", async () => {
    const doomed = await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asAdminA())
      .send({ name: "Doomed Clinic", slug: "doomed-clinic" })
      .expect(201);

    await request(server)
      .delete(`/api/v1/organizations/${doomed.body.data.id}`)
      .set("Authorization", await asAdminA())
      .expect(403);

    await request(server)
      .delete(`/api/v1/organizations/${doomed.body.data.id}`)
      .set("Authorization", await asPlatform())
      .expect(200);

    await request(server)
      .get(`/api/v1/organizations/${doomed.body.data.id}`)
      .set("Authorization", await asAdminA())
      .expect(403);
  });

  // ------------------------------------------------------ tenant isolation
  it("never lets Hospital A's admin read Hospital B's members", async () => {
    await request(server)
      .get(`/api/v1/organizations/${orgBId}/members`)
      .set("Authorization", await asAdminA())
      .expect(403);
  });

  it("never lets Hospital A's admin read Hospital B's details", async () => {
    await request(server)
      .get(`/api/v1/organizations/${orgBId}`)
      .set("Authorization", await asAdminA())
      .expect(403);
  });

  it("answers a uniform 403 for organizations that do not exist", async () => {
    await request(server)
      .get("/api/v1/organizations/99999999-9999-4999-9999-999999999999")
      .set("Authorization", await asAdminA())
      .expect(403);
  });

  it("grants SYSTEM-scope access across organizations", async () => {
    const response = await request(server)
      .get(`/api/v1/organizations/${orgBId}/members`)
      .set("Authorization", await asPlatform())
      .expect(200);
    const emails = (response.body.data.items as { email: string }[]).map(
      (entry) => entry.email,
    );
    expect(emails).toContain("admin@riverside.example");
  });

  it("scopes user listings to the resolved organization", async () => {
    const response = await request(server)
      .get("/api/v1/users")
      .set("Authorization", await asAdminB())
      .expect(200);
    const emails = (response.body.data.items as { email: string }[]).map(
      (entry) => entry.email,
    );
    expect(emails).toContain("admin@riverside.example");
    expect(emails).not.toContain("nurse@citygeneral.example");
  });

  it("switches context via the x-organization-id header", async () => {
    const defaultView = await request(server)
      .get("/api/v1/users")
      .set("Authorization", await asDual())
      .expect(200);
    const defaultEmails = (
      defaultView.body.data.items as { email: string }[]
    ).map((entry) => entry.email);
    expect(defaultEmails).toContain("nurse@citygeneral.example");

    const switchedView = await request(server)
      .get("/api/v1/users")
      .set("Authorization", await asDual())
      .set("x-organization-id", orgBId)
      .expect(200);
    const switchedEmails = (
      switchedView.body.data.items as { email: string }[]
    ).map((entry) => entry.email);
    expect(switchedEmails).toContain("admin@riverside.example");
    expect(switchedEmails).not.toContain("nurse@citygeneral.example");
  });

  it("evaluates permissions per organization for a multi-organization user", async () => {
    // The dual user is HOSPITAL_ADMIN in hospital A (organization.update)
    // but SCHEDULER in hospital B (no organization.update): the same
    // user, the same endpoint — authorization follows the resolved
    // membership of each organization.
    await request(server)
      .patch(`/api/v1/organizations/${orgAId}`)
      .set("Authorization", await asDual())
      .send({ name: "City General Hospital — North" })
      .expect(200);

    await request(server)
      .patch(`/api/v1/organizations/${orgBId}`)
      .set("Authorization", await asDual())
      .send({ name: "Should Not Work" })
      .expect(403);
  });

  it("rejects a header naming an organization the caller is not a member of", async () => {
    await request(server)
      .get("/api/v1/users")
      .set("Authorization", await asAdminA())
      .set("x-organization-id", orgBId)
      .expect(403);
  });

  it("denies user listings to members without user.read", async () => {
    await request(server)
      .get("/api/v1/users")
      .set("Authorization", await asHcpA())
      .expect(403);
  });

  // -------------------------------------------------- member administration
  it("lists members with their roles", async () => {
    const response = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const emails = (response.body.data.items as { email: string }[]).map(
      (entry) => entry.email,
    );
    expect(emails).toEqual(
      expect.arrayContaining([
        "admin@citygeneral.example",
        "nurse@citygeneral.example",
      ]),
    );
    const nurse = (
      response.body.data.items as { email: string; roles: string[] }[]
    ).find((entry) => entry.email === "nurse@citygeneral.example");
    expect(nurse?.roles).toEqual(["HEALTHCARE_PROFESSIONAL"]);
  });

  it("replaces the role set of a member", async () => {
    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const nurse = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "nurse@citygeneral.example");

    const response = await request(server)
      .put(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/roles`,
      )
      .set("Authorization", await asAdminA())
      .send({ roles: ["SCHEDULER"] })
      .expect(200);
    expect(response.body.data.roles).toEqual(["SCHEDULER"]);
  });

  it("grants the union of multiple roles to one membership", async () => {
    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const nurse = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "nurse@citygeneral.example");

    // HEALTHCARE_PROFESSIONAL alone cannot list members; READ_ONLY can
    // list but not invite. The union must grant exactly that: read, no invite.
    const updated = await request(server)
      .put(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/roles`,
      )
      .set("Authorization", await asAdminA())
      .send({ roles: ["HEALTHCARE_PROFESSIONAL", "READ_ONLY"] })
      .expect(200);
    expect(updated.body.data.roles).toEqual([
      "HEALTHCARE_PROFESSIONAL",
      "READ_ONLY",
    ]);

    await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asHcpA())
      .expect(200);
    await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asHcpA())
      .send({ email: "union-probe@example.com", role: "READ_ONLY" })
      .expect(403);

    // Restore the single role for the subsequent tests.
    await request(server)
      .put(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/roles`,
      )
      .set("Authorization", await asAdminA())
      .send({ roles: ["HEALTHCARE_PROFESSIONAL"] })
      .expect(200);
  });

  it("blocks changing your own roles", async () => {
    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const self = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "admin@citygeneral.example");

    await request(server)
      .put(
        `/api/v1/organizations/${orgAId}/members/${self?.membershipId}/roles`,
      )
      .set("Authorization", await asAdminA())
      .send({ roles: ["READ_ONLY"] })
      .expect(403);
  });

  it("refuses a SYSTEM-scope role anywhere in the set", async () => {
    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const nurse = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "nurse@citygeneral.example");

    await request(server)
      .put(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/roles`,
      )
      .set("Authorization", await asAdminA())
      .send({ roles: ["READ_ONLY", "PLATFORM_ADMIN"] })
      .expect(422);
  });

  it("requires at least one role per membership", async () => {
    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const nurse = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "nurse@citygeneral.example");

    await request(server)
      .put(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/roles`,
      )
      .set("Authorization", await asAdminA())
      .send({ roles: [] })
      .expect(400);
  });

  it("suspends and reactivates a membership — access follows the status", async () => {
    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const nurse = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "nurse@citygeneral.example");

    await request(server)
      .patch(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/deactivate`,
      )
      .set("Authorization", await asAdminA())
      .expect(200);

    // Suspended: no organization context, no access.
    await request(server)
      .get("/api/v1/users")
      .set("Authorization", await asHcpA())
      .expect(403);

    await request(server)
      .patch(
        `/api/v1/organizations/${orgAId}/members/${nurse?.membershipId}/reactivate`,
      )
      .set("Authorization", await asAdminA())
      .expect(200);

    await request(server)
      .get(`/api/v1/organizations/${orgAId}`)
      .set("Authorization", await asHcpA())
      .expect(200);
  });

  it("removes a member (soft delete)", async () => {
    const invited = addUser(prisma, { email: "temp@citygeneral.example" });
    addMembership(
      prisma,
      invited,
      prisma.state.organizations.find((org) => org.id === orgAId)!,
      "READ_ONLY",
    );

    const members = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members?pageSize=50`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const temp = (
      members.body.data.items as { membershipId: string; email: string }[]
    ).find((entry) => entry.email === "temp@citygeneral.example");

    await request(server)
      .delete(`/api/v1/organizations/${orgAId}/members/${temp?.membershipId}`)
      .set("Authorization", await asAdminA())
      .expect(200);

    const after = await request(server)
      .get(`/api/v1/organizations/${orgAId}/members?pageSize=50`)
      .set("Authorization", await asAdminA())
      .expect(200);
    const emails = (after.body.data.items as { email: string }[]).map(
      (entry) => entry.email,
    );
    expect(emails).not.toContain("temp@citygeneral.example");
  });

  // --------------------------------------------------------- invitations
  it("runs the full invitation lifecycle without e-mail", async () => {
    // 1. Invite — the token is returned exactly once.
    const invited = await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asAdminA())
      .send({ email: "newnurse@example.com", role: "HEALTHCARE_PROFESSIONAL" })
      .expect(201);

    const { token, acceptUrl, membershipId } = invited.body.data as {
      token: string;
      acceptUrl: string;
      membershipId: string;
    };
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(acceptUrl).toBe(
      `https://app.hwp.test/accept-invitation?token=${token}`,
    );

    // The stored token is a SHA-256 hash — never the raw token.
    const stored = prisma.state.memberships.find(
      (entry) => entry.id === membershipId,
    );
    expect(stored?.invitationTokenHash).toBe(hashInvitationToken(token));
    expect(stored?.status).toBe("INVITED");
    // The initial role is attached through the join table (ADR-0007).
    const initialRoles = prisma.state.membershipRoles.filter(
      (entry) => entry.membershipId === membershipId,
    );
    expect(initialRoles).toHaveLength(1);
    expect(
      prisma.state.roles.find((role) => role.id === initialRoles[0]?.roleId)
        ?.key,
    ).toBe("HEALTHCARE_PROFESSIONAL");

    // 2. Public preview — no session required.
    const preview = await request(server)
      .get(`/api/v1/invitations/preview?token=${token}`)
      .expect(200);
    expect(preview.body.data.organizationName).toBe(
      "City General Hospital — North",
    );
    expect(preview.body.data.email).toBe("newnurse@example.com");

    // 3. The invitee cannot act before accepting.
    const inviteeAuth = await bearer("auth0|new-nurse", "newnurse@example.com");
    await request(server)
      .get("/api/v1/users")
      .set("Authorization", inviteeAuth)
      .expect(403);

    // 4. A different account cannot accept the invitation.
    await request(server)
      .post("/api/v1/invitations/accept")
      .set("Authorization", await asAdminB())
      .send({ token })
      .expect(403);

    // 5. Acceptance activates membership and account.
    const accepted = await request(server)
      .post("/api/v1/invitations/accept")
      .set("Authorization", inviteeAuth)
      .send({ token })
      .expect(200);
    expect(accepted.body.data.role).toBe("HEALTHCARE_PROFESSIONAL");

    // 6. The new member now holds a working context.
    const me = await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", inviteeAuth)
      .expect(200);
    expect(me.body.data.memberships).toEqual([
      expect.objectContaining({
        organizationSlug: "city-general-hospital",
        status: "ACTIVE",
      }),
    ]);

    // 7. Tokens are single-use.
    await request(server)
      .post("/api/v1/invitations/accept")
      .set("Authorization", inviteeAuth)
      .send({ token })
      .expect(404);
  });

  it("rejects inviting someone who is already a member", async () => {
    await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asAdminA())
      .send({ email: "nurse@citygeneral.example", role: "READ_ONLY" })
      .expect(409);
  });

  it("rejects invitations with a SYSTEM-scope role", async () => {
    await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asAdminA())
      .send({ email: "sneaky@example.com", role: "PLATFORM_ADMIN" })
      .expect(422);
  });

  it("requires member.invite to create invitations", async () => {
    await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asHcpA())
      .send({ email: "nobody@example.com", role: "READ_ONLY" })
      .expect(403);
  });

  it("answers a uniform 404 for unknown invitation tokens", async () => {
    await request(server)
      .get(`/api/v1/invitations/preview?token=${"0".repeat(64)}`)
      .expect(404);
  });

  it("rejects expired invitations", async () => {
    const invited = await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asAdminA())
      .send({ email: "late@example.com", role: "READ_ONLY" })
      .expect(201);
    const { token, membershipId } = invited.body.data as {
      token: string;
      membershipId: string;
    };

    const stored = prisma.state.memberships.find(
      (entry) => entry.id === membershipId,
    );
    stored!.invitationExpiresAt = new Date(Date.now() - 60_000);

    await request(server)
      .post("/api/v1/invitations/accept")
      .set("Authorization", await bearer("auth0|late", "late@example.com"))
      .send({ token })
      .expect(410);
  });

  // --------------------------------------------------- organization settings
  it("serves default settings for every organization", async () => {
    const response = await request(server)
      .get(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asAdminA())
      .expect(200);
    expect(response.body.data).toMatchObject({
      organizationId: orgAId,
      timezone: "UTC",
      currency: "USD",
      weekStart: 1,
      shiftApprovalRequired: false,
    });
  });

  it("lets any member read settings but only administrators change them", async () => {
    await request(server)
      .get(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asHcpA())
      .expect(200);

    await request(server)
      .patch(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asHcpA())
      .send({ timezone: "Europe/Berlin" })
      .expect(403);

    const updated = await request(server)
      .patch(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asAdminA())
      .send({
        timezone: "Europe/Berlin",
        weekStart: 1,
        shiftApprovalRequired: true,
      })
      .expect(200);
    expect(updated.body.data).toMatchObject({
      timezone: "Europe/Berlin",
      shiftApprovalRequired: true,
    });

    const reread = await request(server)
      .get(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asAdminA())
      .expect(200);
    expect(reread.body.data.timezone).toBe("Europe/Berlin");
  });

  it("validates settings values", async () => {
    await request(server)
      .patch(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asAdminA())
      .send({ currency: "euro" })
      .expect(400);

    await request(server)
      .patch(`/api/v1/organizations/${orgAId}/settings`)
      .set("Authorization", await asAdminA())
      .send({ timezone: "Not/A_Timezone" })
      .expect(422);
  });

  it("keeps settings isolated across organizations", async () => {
    await request(server)
      .patch(`/api/v1/organizations/${orgBId}/settings`)
      .set("Authorization", await asAdminA())
      .send({ timezone: "Asia/Tokyo" })
      .expect(403);
  });

  // ------------------------------------------------------------ audit trail
  it("records domain events in the append-only audit trail", async () => {
    const created = await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asAdminA())
      .send({ name: "Audited Clinic", slug: "audited-clinic" })
      .expect(201);

    const creationEvents = prisma.state.auditEvents.filter(
      (event) =>
        event.action === "organization.created" &&
        event.targetId === created.body.data.id,
    );
    expect(creationEvents).toHaveLength(1);
    expect(creationEvents[0]).toMatchObject({
      actorId: adminAId,
      organizationId: created.body.data.id,
      targetType: "organization",
    });
    // PII-free by construction: no e-mails or names in the metadata.
    expect(creationEvents[0]?.metadata).toEqual({
      slug: "audited-clinic",
      founderMembership: true,
    });

    const invited = await request(server)
      .post(`/api/v1/organizations/${orgAId}/members/invitations`)
      .set("Authorization", await asAdminA())
      .send({ email: "audit-trail@example.com", role: "READ_ONLY" })
      .expect(201);
    const invitationEvents = prisma.state.auditEvents.filter(
      (event) =>
        event.action === "member.invited" &&
        event.targetId === invited.body.data.membershipId,
    );
    expect(invitationEvents).toHaveLength(1);
    expect(invitationEvents[0]?.metadata).toMatchObject({
      roles: ["READ_ONLY"],
    });
  });

  // ------------------------------------------------------------- catalogs
  it("serves the role catalog with scopes and permissions", async () => {
    const response = await request(server)
      .get("/api/v1/roles")
      .set("Authorization", await asAdminA())
      .expect(200);
    const roles = response.body.data as {
      key: string;
      scope: string;
      permissions: string[];
    }[];
    const platformAdmin = roles.find((role) => role.key === "PLATFORM_ADMIN");
    expect(platformAdmin?.scope).toBe("SYSTEM");
    expect(platformAdmin?.permissions).toContain("organization.delete");
    const hospitalAdmin = roles.find((role) => role.key === "HOSPITAL_ADMIN");
    expect(hospitalAdmin?.scope).toBe("ORGANIZATION");
  });

  it("requires role.read for the role catalog", async () => {
    const readOnlyAuth = await bearer(
      "auth0|readonly-b",
      "readonly@riverside.example",
    );
    await request(server)
      .get("/api/v1/roles")
      .set("Authorization", readOnlyAuth)
      .expect(403);
  });

  it("serves the permission catalog", async () => {
    const response = await request(server)
      .get("/api/v1/permissions")
      .set("Authorization", await asAdminA())
      .expect(200);
    const keys = (response.body.data as { key: string }[]).map(
      (entry) => entry.key,
    );
    expect(keys).toContain("organization.create");
    expect(keys).toContain("shift.publish");
  });
});
