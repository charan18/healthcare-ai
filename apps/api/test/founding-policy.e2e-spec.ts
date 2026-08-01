/**
 * Organization founding policy e2e (ADR-0007).
 *
 * With ALLOW_SELF_SERVICE_ORGANIZATIONS=false, self-service founding is
 * disabled: regular members get a 403, while SYSTEM-scope access can
 * still provision organizations — without an automatic founder
 * membership (an administrator is invited afterwards).
 */
import type { Server } from "node:http";

import request from "supertest";

import {
  buildInMemoryPrisma,
  type InMemoryPrisma,
} from "./support/in-memory-prisma";
import { addMembership, addOrganization, addUser } from "./support/seed-state";
import { buildTestApp, type TestApp } from "./support/test-app";

describe("Organization founding policy (e2e)", () => {
  let testApp: TestApp;
  let server: Server;
  let prisma: InMemoryPrisma;

  const bearer = (subject: string, email: string) =>
    testApp
      .sign({ email, email_verified: true }, { subject })
      .then((token) => `Bearer ${token}`);

  const asPlatform = () => bearer("auth0|platform", "root@blueorbit.example");
  const asMember = () => bearer("auth0|member", "member@citygeneral.example");

  beforeAll(async () => {
    prisma = buildInMemoryPrisma();

    const platform = addOrganization(prisma, {
      name: "Blue Orbit Innovation Labs",
      slug: "blue-orbit-platform",
    });
    const hospital = addOrganization(prisma, {
      name: "City General Hospital",
      slug: "city-general-hospital",
    });

    const platformAdmin = addUser(prisma, {
      email: "root@blueorbit.example",
      auth0UserId: "auth0|platform",
    });
    addMembership(prisma, platformAdmin, platform, "PLATFORM_ADMIN");

    const member = addUser(prisma, {
      email: "member@citygeneral.example",
      auth0UserId: "auth0|member",
    });
    addMembership(prisma, member, hospital, "SCHEDULER");

    testApp = await buildTestApp(prisma, {
      ALLOW_SELF_SERVICE_ORGANIZATIONS: "false",
    });
    server = testApp.server;
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it("forbids self-service founding when the flag is disabled", async () => {
    await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asMember())
      .send({ name: "Self Founded", slug: "self-founded" })
      .expect(403);

    expect(
      prisma.state.organizations.some((org) => org.slug === "self-founded"),
    ).toBe(false);
  });

  it("provisions organizations for system access without a founder membership", async () => {
    const created = await request(server)
      .post("/api/v1/organizations")
      .set("Authorization", await asPlatform())
      .send({ name: "Provisioned Hospital", slug: "provisioned-hospital" })
      .expect(201);
    expect(created.body.data.slug).toBe("provisioned-hospital");

    // Default settings are created even in provisioning mode.
    expect(
      prisma.state.organizationSettings.some(
        (settings) => settings.organizationId === created.body.data.id,
      ),
    ).toBe(true);

    // No automatic membership: the new organization has no members yet…
    const members = await request(server)
      .get(`/api/v1/organizations/${created.body.data.id}/members`)
      .set("Authorization", await asPlatform())
      .expect(200);
    expect(members.body.data.total).toBe(0);

    // …and it does not appear in the platform admin's own organizations.
    const mine = await request(server)
      .get("/api/v1/organizations")
      .set("Authorization", await asPlatform())
      .expect(200);
    const slugs = (mine.body.data as { slug: string }[]).map(
      (entry) => entry.slug,
    );
    expect(slugs).not.toContain("provisioned-hospital");
  });
});
