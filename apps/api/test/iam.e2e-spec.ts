/**
 * IAM e2e — authentication, identity linking and first-login
 * provisioning over the real guard chain (JwtAuth → OrganizationContext
 * → Permissions → Roles) with real RS256 signatures and in-memory
 * infrastructure (ADR-0005, ADR-0006).
 */
import type { Server } from "node:http";

import request from "supertest";

import {
  buildInMemoryPrisma,
  type InMemoryPrisma,
} from "./support/in-memory-prisma";
import { addMembership, addOrganization, addUser } from "./support/seed-state";
import { buildTestApp, NAMESPACE, type TestApp } from "./support/test-app";

describe("IAM (e2e)", () => {
  let testApp: TestApp;
  let server: Server;
  let prisma: InMemoryPrisma;

  beforeAll(async () => {
    prisma = buildInMemoryPrisma();

    const hospital = addOrganization(prisma, {
      name: "City General Hospital",
      slug: "city-general-hospital",
    });
    const admin = addUser(prisma, {
      email: "admin@citygeneral.example",
      auth0UserId: "auth0|admin",
    });
    addMembership(prisma, admin, hospital, "HOSPITAL_ADMIN");

    const unlinked = addUser(prisma, { email: "hr@citygeneral.example" });
    addMembership(prisma, unlinked, hospital, "SCHEDULER");

    addUser(prisma, {
      email: "suspended@citygeneral.example",
      auth0UserId: "auth0|suspended",
      status: "SUSPENDED",
    });

    testApp = await buildTestApp(prisma, { IAM_AUTO_PROVISION: "true" });
    server = testApp.server;
  });

  afterAll(async () => {
    await testApp?.close();
  });

  it("rejects requests without a token", async () => {
    await request(server).get("/api/v1/users/me").expect(401);
  });

  it("rejects an expired token (real signature verification)", async () => {
    const token = await testApp.sign(
      { email: "admin@citygeneral.example" },
      { expiresIn: "-10m" },
    );
    await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  });

  it("rejects a token for a different audience", async () => {
    const token = await testApp.sign(
      { email: "admin@citygeneral.example" },
      { audience: "https://other.api" },
    );
    await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  });

  it("returns the synced profile with organization context — without internal fields", async () => {
    const token = await testApp.sign({
      email: "admin@citygeneral.example",
      email_verified: true,
    });
    const response = await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.email).toBe("admin@citygeneral.example");
    expect(response.body.data.memberships).toEqual([
      expect.objectContaining({
        organizationSlug: "city-general-hospital",
        roles: ["HOSPITAL_ADMIN"],
        status: "ACTIVE",
      }),
    ]);
    expect(response.body.data.roles).toEqual(["HOSPITAL_ADMIN"]);
    expect(response.body.data.permissions).toContain("user.read");
    expect(response.body.data).not.toHaveProperty("auth0UserId");
    expect(response.body.data).not.toHaveProperty("passwordHash");
  });

  it("links a pre-provisioned account on first login by verified email", async () => {
    const token = await testApp.sign(
      { email: "hr@citygeneral.example", email_verified: true },
      { subject: "auth0|hr-new-identity" },
    );
    const response = await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.email).toBe("hr@citygeneral.example");
    const linked = prisma.state.users.find(
      (user) => user.email === "hr@citygeneral.example",
    );
    expect(linked?.auth0UserId).toBe("auth0|hr-new-identity");
  });

  it("refuses to link when the provider email is unverified", async () => {
    addUser(prisma, { email: "recruiter@citygeneral.example" });
    const token = await testApp.sign(
      { email: "recruiter@citygeneral.example", email_verified: false },
      { subject: "auth0|unverified" },
    );
    await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  });

  it("rejects an unknown identity without an organization claim", async () => {
    const token = await testApp.sign(
      { email: "stranger@example.com", email_verified: true },
      { subject: "auth0|stranger" },
    );
    await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
  });

  it("auto-provisions a first-login user carrying an organization claim", async () => {
    const token = await testApp.sign(
      {
        email: "newdoc@citygeneral.example",
        email_verified: true,
        given_name: "New",
        family_name: "Doc",
        [`${NAMESPACE}/organization_slug`]: "city-general-hospital",
      },
      { subject: "auth0|new-doc" },
    );
    const response = await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.memberships).toEqual([
      expect.objectContaining({
        organizationSlug: "city-general-hospital",
        roles: ["HEALTHCARE_PROFESSIONAL"],
      }),
    ]);
    expect(response.body.data.roles).toEqual(["HEALTHCARE_PROFESSIONAL"]);
  });

  it("rejects a suspended account", async () => {
    const token = await testApp.sign(
      { email: "suspended@citygeneral.example" },
      {
        subject: "auth0|suspended",
      },
    );
    await request(server)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  });

  it("credential endpoints from the custom-IAM era are gone", async () => {
    await request(server)
      .post("/api/v1/auth/login")
      .send({ email: "admin@citygeneral.example", password: "whatever" })
      .expect(404);
    await request(server)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: "whatever" })
      .expect(404);
  });
});
