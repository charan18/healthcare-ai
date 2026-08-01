/**
 * Workforce module e2e (Sprint 4).
 *
 * Covers: tenant isolation, permission enforcement, registration
 * uniqueness, expired-registration guard, availability self-service,
 * and the full verification state machine — all over the real guard
 * chain with in-memory infrastructure.
 */
import type { Server } from "node:http";

import request from "supertest";

import {
  buildInMemoryPrisma,
  type InMemoryPrisma,
} from "./support/in-memory-prisma";
import {
  addHealthcareProfessional,
  addMembership,
  addOrganization,
  addProfession,
  addProfessionalRegistration,
  addRegistrationAuthority,
  addUser,
} from "./support/seed-state";
import { buildTestApp, type TestApp } from "./support/test-app";

describe("Workforce module (e2e)", () => {
  let testApp: TestApp;
  let server: Server;
  let prisma: InMemoryPrisma;

  let orgAId: string;
  let orgBId: string;
  let adminAUserId: string;
  let hcpAUserId: string;
  let professionId: string;
  let authorityId: string;

  const bearer = (subject: string, email: string) =>
    testApp
      .sign({ email, email_verified: true }, { subject })
      .then((t) => `Bearer ${t}`);

  const asAdminA = () =>
    bearer("auth0|wf-admin-a", "wf-admin@citygeneral.example");
  const asAdminB = () =>
    bearer("auth0|wf-admin-b", "wf-admin@riverside.example");
  const asHcpA = () => bearer("auth0|wf-hcp-a", "wf-hcp@citygeneral.example");
  const asReadOnly = () =>
    bearer("auth0|wf-readonly-a", "wf-readonly@citygeneral.example");

  beforeAll(async () => {
    prisma = buildInMemoryPrisma();

    const hospitalA = addOrganization(prisma, {
      name: "City General Hospital",
      slug: "city-general-wf",
    });
    const hospitalB = addOrganization(prisma, {
      name: "Riverside Clinic",
      slug: "riverside-clinic-wf",
    });
    orgAId = hospitalA.id;
    orgBId = hospitalB.id;

    const adminA = addUser(prisma, {
      email: "wf-admin@citygeneral.example",
      auth0UserId: "auth0|wf-admin-a",
    });
    addMembership(prisma, adminA, hospitalA, "HOSPITAL_ADMIN");
    adminAUserId = adminA.id;

    const adminB = addUser(prisma, {
      email: "wf-admin@riverside.example",
      auth0UserId: "auth0|wf-admin-b",
    });
    addMembership(prisma, adminB, hospitalB, "HOSPITAL_ADMIN");

    const hcpA = addUser(prisma, {
      email: "wf-hcp@citygeneral.example",
      auth0UserId: "auth0|wf-hcp-a",
    });
    addMembership(prisma, hcpA, hospitalA, "HEALTHCARE_PROFESSIONAL");
    hcpAUserId = hcpA.id;

    const readOnlyA = addUser(prisma, {
      email: "wf-readonly@citygeneral.example",
      auth0UserId: "auth0|wf-readonly-a",
    });
    addMembership(prisma, readOnlyA, hospitalA, "READ_ONLY");

    const profession = addProfession(prisma, { key: "NURSE", name: "Nurse" });
    professionId = profession.id;

    const authority = addRegistrationAuthority(prisma, {
      key: "NMC",
      name: "Nursing and Midwifery Council",
    });
    authorityId = authority.id;

    testApp = await buildTestApp(prisma);
    server = testApp.server;
  });

  afterAll(async () => {
    await testApp.close();
  });

  // ── 1. Permission denial: READ_ONLY cannot create a professional ──────────

  describe("Permission enforcement", () => {
    it("denies professional creation to READ_ONLY members (403)", async () => {
      const token = await asReadOnly();
      const res = await request(server)
        .post(`/api/v1/organizations/${orgAId}/professionals`)
        .set("Authorization", token)
        .send({
          userId: adminAUserId,
          professionId,
          employmentType: "FULL_TIME",
        });

      expect(res.status).toBe(403);
    });

    it("denies professional creation when the caller has no workforce.create permission (403)", async () => {
      // HEALTHCARE_PROFESSIONAL role has workforce.self but not workforce.create
      const token = await asHcpA();
      const res = await request(server)
        .post(`/api/v1/organizations/${orgAId}/professionals`)
        .set("Authorization", token)
        .send({
          userId: hcpAUserId,
          professionId,
          employmentType: "PART_TIME",
        });

      expect(res.status).toBe(403);
    });
  });

  // ── 2. Professional creation and tenant isolation ─────────────────────────

  describe("Professional CRUD and tenant isolation", () => {
    let professionalId: string;

    it("Hospital A admin creates a professional profile (201)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(`/api/v1/organizations/${orgAId}/professionals`)
        .set("Authorization", token)
        .send({
          userId: hcpAUserId,
          professionId,
          employmentType: "FULL_TIME",
          experienceYears: 3,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.organizationId).toBe(orgAId);
      expect(res.body.data.professionKey).toBe("NURSE");
      expect(res.body.data.verificationStatus).toBe("DRAFT");
      professionalId = res.body.data.id as string;
    });

    it("Hospital A admin can search and find the created professional", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .get(`/api/v1/organizations/${orgAId}/professionals`)
        .set("Authorization", token);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].id).toBe(professionalId);
    });

    it("Hospital A admin can search by professionId filter", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .get(`/api/v1/organizations/${orgAId}/professionals`)
        .query({ professionId })
        .set("Authorization", token);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      expect(res.body.data.items[0].professionId).toBe(professionId);
    });

    it("Hospital B admin gets an empty list when searching Hospital A's org (different orgId = their own context)", async () => {
      const token = await asAdminB();
      // AdminB is in orgB — their context resolves to orgB which has no professionals
      const res = await request(server)
        .get(`/api/v1/organizations/${orgBId}/professionals`)
        .set("Authorization", token);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(0);
    });

    it("Hospital B admin cannot access Hospital A's organization context (403)", async () => {
      const token = await asAdminB();
      // AdminB is not a member of orgA — guard should block
      const res = await request(server)
        .get(`/api/v1/organizations/${orgAId}/professionals`)
        .set("Authorization", token);

      expect(res.status).toBe(403);
    });

    it("returns the professional detail with all nested collections", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .get(`/api/v1/organizations/${orgAId}/professionals/${professionalId}`)
        .set("Authorization", token);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(professionalId);
      expect(res.body.data.registrations).toEqual([]);
      expect(res.body.data.credentials).toEqual([]);
      expect(res.body.data.availability).toBeNull();
    });
  });

  // ── 3. Registration uniqueness and verification ───────────────────────────

  describe("Professional registrations", () => {
    let professionalId: string;
    let registrationId: string;

    beforeAll(() => {
      const hp = addHealthcareProfessional(prisma, {
        userId: adminAUserId,
        organizationId: orgAId,
        professionId,
      });
      professionalId = hp.id;
    });

    it("creates a registration for a professional (201)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/registrations`,
        )
        .set("Authorization", token)
        .send({
          authorityId,
          registrationNumber: "NMC-WF-001",
          issueDate: "2025-01-01",
          expiryDate: "2028-01-01",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.registrationNumber).toBe("NMC-WF-001");
      expect(res.body.data.verificationStatus).toBe("DRAFT");
      registrationId = res.body.data.id as string;
    });

    it("rejects a duplicate registration number within the same authority (409)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/registrations`,
        )
        .set("Authorization", token)
        .send({
          authorityId,
          registrationNumber: "NMC-WF-001",
          issueDate: "2025-06-01",
        });

      expect(res.status).toBe(409);
    });

    it("allows the same number with a different authority (201)", async () => {
      const authority2 = addRegistrationAuthority(prisma, {
        key: "GMC",
        name: "General Medical Council",
      });
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/registrations`,
        )
        .set("Authorization", token)
        .send({
          authorityId: authority2.id,
          registrationNumber: "NMC-WF-001",
          issueDate: "2025-01-01",
        });

      expect(res.status).toBe(201);
    });

    it("cannot approve an expired registration (422)", async () => {
      const expiredReg = addProfessionalRegistration(prisma, {
        professionalId,
        authorityId,
        registrationNumber: "EXPIRED-001",
        expiryDate: new Date("2020-01-01"),
      });
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/registrations/${expiredReg.id}/approve`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(422);
    });

    it("approves a valid registration and returns VERIFIED status (200)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/registrations/${registrationId}/approve`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(201);
      expect(res.body.data.verificationStatus).toBe("VERIFIED");
    });
  });

  // ── 4. Availability self-service ─────────────────────────────────────────

  describe("Availability management", () => {
    let professionalId: string;

    beforeAll(() => {
      const hp = addHealthcareProfessional(prisma, {
        userId: hcpAUserId,
        organizationId: orgAId,
        professionId,
      });
      professionalId = hp.id;
    });

    it("healthcare professional can upsert their own availability (200)", async () => {
      const token = await asHcpA();
      const res = await request(server)
        .put(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/availability`,
        )
        .set("Authorization", token)
        .send({
          status: "AVAILABLE",
          preferredShift: "DAY",
          preferredDays: [1, 2, 3],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("AVAILABLE");
      expect(res.body.data.professionalId).toBe(professionalId);
    });

    it("read-only member cannot update availability (403)", async () => {
      const token = await asReadOnly();
      const res = await request(server)
        .put(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/availability`,
        )
        .set("Authorization", token)
        .send({ status: "UNAVAILABLE" });

      expect(res.status).toBe(403);
    });
  });

  // ── 5. Verification state machine ────────────────────────────────────────

  describe("Verification flow: submit → approve", () => {
    let professionalId: string;

    beforeAll(() => {
      const hp = addHealthcareProfessional(prisma, {
        userId: hcpAUserId,
        organizationId: orgAId,
        professionId,
        verificationStatus: "DRAFT",
      });
      professionalId = hp.id;
    });

    it("healthcare professional submits their profile for verification (201)", async () => {
      const token = await asHcpA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/verification/submit`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(201);
      expect(res.body.data.verificationStatus).toBe("SUBMITTED");
    });

    it("cannot re-submit from SUBMITTED status (422)", async () => {
      const token = await asHcpA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/verification/submit`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(422);
    });

    it("admin approves the submitted profile (201)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/verification/approve`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(201);
      expect(res.body.data.verificationStatus).toBe("VERIFIED");
    });

    it("cannot approve from VERIFIED status (422)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${professionalId}/verification/approve`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(422);
    });
  });

  // ── 6. Verification: self-only enforcement ────────────────────────────────

  describe("Verification: self-only submission", () => {
    let otherProfessionalId: string;

    beforeAll(() => {
      // A different professional (not hcpA's profile)
      const hp = addHealthcareProfessional(prisma, {
        userId: adminAUserId,
        organizationId: orgAId,
        professionId,
        verificationStatus: "DRAFT",
      });
      otherProfessionalId = hp.id;
    });

    it("healthcare professional cannot submit another user's profile (403)", async () => {
      const token = await asHcpA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${otherProfessionalId}/verification/submit`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(403);
    });

    it("admin with workforce.verify can submit on behalf of any professional (201)", async () => {
      const token = await asAdminA();
      const res = await request(server)
        .post(
          `/api/v1/organizations/${orgAId}/professionals/${otherProfessionalId}/verification/submit`,
        )
        .set("Authorization", token);

      expect(res.status).toBe(201);
      expect(res.body.data.verificationStatus).toBe("SUBMITTED");
    });
  });
});
