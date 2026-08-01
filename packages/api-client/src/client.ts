import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import type {
  AcceptedInvitation,
  AddProfessionalCredentialInput,
  AddProfessionalSkillInput,
  ApiErrorResponse,
  ApiResponse,
  CreateCredentialInput,
  CreateDocumentInput,
  CreateHealthcareProfessionalInput,
  CreateOrganizationInput,
  CreateProfessionInput,
  CreateRegistrationAuthorityInput,
  CreateRegistrationInput,
  CreateSkillInput,
  CreateSpecialtyInput,
  CreatedInvitation,
  HealthReport,
  InvitationPreview,
  InviteMemberInput,
  MembershipStatus,
  Paginated,
  PublicAvailability,
  PublicCredential,
  PublicDocument,
  PublicHealthcareProfessional,
  PublicHealthcareProfessionalDetail,
  PublicMember,
  PublicOrganization,
  PublicOrganizationSettings,
  PublicPermission,
  PublicProfession,
  PublicProfessionalCredential,
  PublicProfessionalSkill,
  PublicRegistration,
  PublicRegistrationAuthority,
  PublicRole,
  PublicSkill,
  PublicSpecialty,
  PublicUser,
  RejectVerificationInput,
  RoleKey,
  SearchHealthcareProfessionalsParams,
  UpdateCredentialInput,
  UpdateHealthcareProfessionalInput,
  UpdateOrganizationInput,
  UpdateOrganizationSettingsInput,
  UpdateProfessionInput,
  UpdateRegistrationAuthorityInput,
  UpdateRegistrationInput,
  UpdateSkillInput,
  UpdateSpecialtyInput,
  UpsertAvailabilityInput,
} from "@hwp/types";
import { ORGANIZATION_HEADER } from "@hwp/types";

import { ApiClientError } from "./errors";

export interface ApiClientOptions {
  /** Base URL of the API, e.g. "http://localhost:4000/api". */
  baseURL: string;
  /**
   * Access-token provider (works for web and React Native). The API is
   * client-agnostic (ADR-0005): it only ever sees a Bearer token issued
   * by the identity provider — web sources it from the Auth0 session,
   * mobile will source it from the native Auth0 SDK.
   */
  getAccessToken?: () => string | null | Promise<string | null>;
  /**
   * Active organization provider (ADR-0006). The resolved id is sent
   * as `x-organization-id`; the API always validates it against the
   * caller's memberships — this is a selector, never a credential.
   */
  getOrganizationId?: () => string | null | Promise<string | null>;
  /** Correlation id generator; injectable so mobile can use its own uuid. */
  createRequestId?: () => string;
  timeoutMs?: number;
}

export interface ListUsersParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
  status?: PublicUser["status"];
}

export interface ListOrganizationsParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface ListMembersParams {
  page?: number;
  pageSize?: number;
  status?: MembershipStatus;
  search?: string;
}

export interface ApiClient {
  http: AxiosInstance;
  health: {
    check: () => Promise<HealthReport>;
  };
  users: {
    me: () => Promise<PublicUser>;
    list: (params?: ListUsersParams) => Promise<Paginated<PublicUser>>;
    getById: (id: string) => Promise<PublicUser>;
    update: (id: string, input: UpdateUserInput) => Promise<PublicUser>;
  };
  organizations: {
    /** The caller's own organizations (org switcher). */
    mine: () => Promise<PublicOrganization[]>;
    /** Platform directory — SYSTEM-scope access only. */
    directory: (
      params?: ListOrganizationsParams,
    ) => Promise<Paginated<PublicOrganization>>;
    create: (input: CreateOrganizationInput) => Promise<PublicOrganization>;
    getById: (organizationId: string) => Promise<PublicOrganization>;
    update: (
      organizationId: string,
      input: UpdateOrganizationInput,
    ) => Promise<PublicOrganization>;
    remove: (organizationId: string) => Promise<PublicOrganization>;
    /** Operational configuration (ADR-0007). */
    getSettings: (
      organizationId: string,
    ) => Promise<PublicOrganizationSettings>;
    updateSettings: (
      organizationId: string,
      input: UpdateOrganizationSettingsInput,
    ) => Promise<PublicOrganizationSettings>;
  };
  members: {
    list: (
      organizationId: string,
      params?: ListMembersParams,
    ) => Promise<Paginated<PublicMember>>;
    invite: (
      organizationId: string,
      input: InviteMemberInput,
    ) => Promise<CreatedInvitation>;
    /** Replaces the complete role set of a membership (ADR-0007). */
    setRoles: (
      organizationId: string,
      membershipId: string,
      roles: RoleKey[],
    ) => Promise<PublicMember>;
    deactivate: (
      organizationId: string,
      membershipId: string,
    ) => Promise<PublicMember>;
    reactivate: (
      organizationId: string,
      membershipId: string,
    ) => Promise<PublicMember>;
    remove: (
      organizationId: string,
      membershipId: string,
    ) => Promise<{ membershipId: string }>;
  };
  invitations: {
    /** Public — the token is the bearer secret. */
    preview: (token: string) => Promise<InvitationPreview>;
    accept: (token: string) => Promise<AcceptedInvitation>;
  };
  roles: {
    list: () => Promise<PublicRole[]>;
    permissions: () => Promise<PublicPermission[]>;
  };
  professions: {
    list: () => Promise<PublicProfession[]>;
    getById: (id: string) => Promise<PublicProfession>;
    create: (input: CreateProfessionInput) => Promise<PublicProfession>;
    update: (
      id: string,
      input: UpdateProfessionInput,
    ) => Promise<PublicProfession>;
    remove: (id: string) => Promise<void>;
  };
  registrationAuthorities: {
    list: () => Promise<PublicRegistrationAuthority[]>;
    getById: (id: string) => Promise<PublicRegistrationAuthority>;
    create: (
      input: CreateRegistrationAuthorityInput,
    ) => Promise<PublicRegistrationAuthority>;
    update: (
      id: string,
      input: UpdateRegistrationAuthorityInput,
    ) => Promise<PublicRegistrationAuthority>;
    remove: (id: string) => Promise<void>;
  };
  specialties: {
    list: () => Promise<PublicSpecialty[]>;
    getById: (id: string) => Promise<PublicSpecialty>;
    create: (input: CreateSpecialtyInput) => Promise<PublicSpecialty>;
    update: (
      id: string,
      input: UpdateSpecialtyInput,
    ) => Promise<PublicSpecialty>;
    remove: (id: string) => Promise<void>;
  };
  credentials: {
    list: () => Promise<PublicCredential[]>;
    getById: (id: string) => Promise<PublicCredential>;
    create: (input: CreateCredentialInput) => Promise<PublicCredential>;
    update: (
      id: string,
      input: UpdateCredentialInput,
    ) => Promise<PublicCredential>;
    remove: (id: string) => Promise<void>;
  };
  skills: {
    list: () => Promise<PublicSkill[]>;
    getById: (id: string) => Promise<PublicSkill>;
    create: (input: CreateSkillInput) => Promise<PublicSkill>;
    update: (id: string, input: UpdateSkillInput) => Promise<PublicSkill>;
    remove: (id: string) => Promise<void>;
  };
  professionals: {
    list: (
      organizationId: string,
      params?: SearchHealthcareProfessionalsParams,
    ) => Promise<Paginated<PublicHealthcareProfessional>>;
    getById: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicHealthcareProfessionalDetail>;
    create: (
      organizationId: string,
      input: CreateHealthcareProfessionalInput,
    ) => Promise<PublicHealthcareProfessional>;
    update: (
      organizationId: string,
      professionalId: string,
      input: UpdateHealthcareProfessionalInput,
    ) => Promise<PublicHealthcareProfessional>;
    remove: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicHealthcareProfessional>;
    listRegistrations: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicRegistration[]>;
    addRegistration: (
      organizationId: string,
      professionalId: string,
      input: CreateRegistrationInput,
    ) => Promise<PublicRegistration>;
    updateRegistration: (
      organizationId: string,
      professionalId: string,
      registrationId: string,
      input: UpdateRegistrationInput,
    ) => Promise<PublicRegistration>;
    removeRegistration: (
      organizationId: string,
      professionalId: string,
      registrationId: string,
    ) => Promise<void>;
    approveRegistration: (
      organizationId: string,
      professionalId: string,
      registrationId: string,
    ) => Promise<PublicRegistration>;
    rejectRegistration: (
      organizationId: string,
      professionalId: string,
      registrationId: string,
    ) => Promise<PublicRegistration>;
    listCredentials: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicProfessionalCredential[]>;
    addCredential: (
      organizationId: string,
      professionalId: string,
      input: AddProfessionalCredentialInput,
    ) => Promise<PublicProfessionalCredential>;
    removeCredential: (
      organizationId: string,
      professionalId: string,
      credentialLinkId: string,
    ) => Promise<void>;
    listSkills: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicProfessionalSkill[]>;
    addSkill: (
      organizationId: string,
      professionalId: string,
      input: AddProfessionalSkillInput,
    ) => Promise<PublicProfessionalSkill>;
    removeSkill: (
      organizationId: string,
      professionalId: string,
      skillLinkId: string,
    ) => Promise<void>;
    listDocuments: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicDocument[]>;
    addDocument: (
      organizationId: string,
      professionalId: string,
      input: CreateDocumentInput,
    ) => Promise<PublicDocument>;
    removeDocument: (
      organizationId: string,
      professionalId: string,
      documentId: string,
    ) => Promise<void>;
    getAvailability: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicAvailability | null>;
    upsertAvailability: (
      organizationId: string,
      professionalId: string,
      input: UpsertAvailabilityInput,
    ) => Promise<PublicAvailability>;
    submitVerification: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicHealthcareProfessionalDetail>;
    approveVerification: (
      organizationId: string,
      professionalId: string,
    ) => Promise<PublicHealthcareProfessionalDetail>;
    rejectVerification: (
      organizationId: string,
      professionalId: string,
      input: RejectVerificationInput,
    ) => Promise<PublicHealthcareProfessionalDetail>;
  };
}

function defaultRequestId(): string {
  // `crypto.randomUUID` exists in browsers, Node ≥ 19 and React Native
  // (with a polyfill); typed structurally so this package stays
  // environment-agnostic and compiles under any lib configuration.
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } })
    .crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Factory for the typed API client shared by the Next.js web app and the
 * future Expo/React Native app. No browser-only APIs are used here.
 *
 * There is deliberately no refresh/retry logic: token lifecycle is the
 * identity provider's concern. A 401 means the session is over — the
 * caller surfaces it and the user signs in again.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const http = axios.create({
    baseURL: options.baseURL,
    timeout: options.timeoutMs ?? 15_000,
    headers: { "Content-Type": "application/json" },
  });

  http.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
    config.headers["x-request-id"] = (
      options.createRequestId ?? defaultRequestId
    )();
    const token = (await options.getAccessToken?.()) ?? null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const organizationId = (await options.getOrganizationId?.()) ?? null;
    if (organizationId) {
      config.headers[ORGANIZATION_HEADER] = organizationId;
    }
    return config;
  });

  http.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (axios.isAxiosError(error) && error.response) {
        const body = error.response.data as Partial<ApiErrorResponse>;
        throw new ApiClientError({
          message: body.error?.message ?? error.message,
          code: body.error?.code ?? "UNKNOWN_ERROR",
          status: error.response.status,
          details: body.error?.details,
          requestId: body.meta?.requestId,
        });
      }
      throw error;
    },
  );

  async function unwrap<T>(config: AxiosRequestConfig): Promise<T> {
    const response = await http.request<ApiResponse<T>>(config);
    return response.data.data;
  }

  async function unwrapVoid(config: AxiosRequestConfig): Promise<void> {
    await http.request(config);
  }

  return {
    http,
    health: {
      check: () => unwrap<HealthReport>({ method: "GET", url: "/v1/health" }),
    },
    users: {
      me: () => unwrap<PublicUser>({ method: "GET", url: "/v1/users/me" }),
      list: (params) =>
        unwrap<Paginated<PublicUser>>({
          method: "GET",
          url: "/v1/users",
          params,
        }),
      getById: (id) =>
        unwrap<PublicUser>({ method: "GET", url: `/v1/users/${id}` }),
      update: (id, input) =>
        unwrap<PublicUser>({
          method: "PATCH",
          url: `/v1/users/${id}`,
          data: input,
        }),
    },
    organizations: {
      mine: () =>
        unwrap<PublicOrganization[]>({
          method: "GET",
          url: "/v1/organizations",
        }),
      directory: (params) =>
        unwrap<Paginated<PublicOrganization>>({
          method: "GET",
          url: "/v1/organizations",
          params: { ...params, scope: "all" },
        }),
      create: (input) =>
        unwrap<PublicOrganization>({
          method: "POST",
          url: "/v1/organizations",
          data: input,
        }),
      getById: (organizationId) =>
        unwrap<PublicOrganization>({
          method: "GET",
          url: `/v1/organizations/${organizationId}`,
        }),
      update: (organizationId, input) =>
        unwrap<PublicOrganization>({
          method: "PATCH",
          url: `/v1/organizations/${organizationId}`,
          data: input,
        }),
      remove: (organizationId) =>
        unwrap<PublicOrganization>({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}`,
        }),
      getSettings: (organizationId) =>
        unwrap<PublicOrganizationSettings>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/settings`,
        }),
      updateSettings: (organizationId, input) =>
        unwrap<PublicOrganizationSettings>({
          method: "PATCH",
          url: `/v1/organizations/${organizationId}/settings`,
          data: input,
        }),
    },
    members: {
      list: (organizationId, params) =>
        unwrap<Paginated<PublicMember>>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/members`,
          params,
        }),
      invite: (organizationId, input) =>
        unwrap<CreatedInvitation>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/members/invitations`,
          data: input,
        }),
      setRoles: (organizationId, membershipId, roles) =>
        unwrap<PublicMember>({
          method: "PUT",
          url: `/v1/organizations/${organizationId}/members/${membershipId}/roles`,
          data: { roles },
        }),
      deactivate: (organizationId, membershipId) =>
        unwrap<PublicMember>({
          method: "PATCH",
          url: `/v1/organizations/${organizationId}/members/${membershipId}/deactivate`,
        }),
      reactivate: (organizationId, membershipId) =>
        unwrap<PublicMember>({
          method: "PATCH",
          url: `/v1/organizations/${organizationId}/members/${membershipId}/reactivate`,
        }),
      remove: (organizationId, membershipId) =>
        unwrap<{ membershipId: string }>({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}/members/${membershipId}`,
        }),
    },
    invitations: {
      preview: (token) =>
        unwrap<InvitationPreview>({
          method: "GET",
          url: "/v1/invitations/preview",
          params: { token },
        }),
      accept: (token) =>
        unwrap<AcceptedInvitation>({
          method: "POST",
          url: "/v1/invitations/accept",
          data: { token },
        }),
    },
    roles: {
      list: () => unwrap<PublicRole[]>({ method: "GET", url: "/v1/roles" }),
      permissions: () =>
        unwrap<PublicPermission[]>({ method: "GET", url: "/v1/permissions" }),
    },
    professions: {
      list: () =>
        unwrap<PublicProfession[]>({ method: "GET", url: "/v1/professions" }),
      getById: (id) =>
        unwrap<PublicProfession>({
          method: "GET",
          url: `/v1/professions/${id}`,
        }),
      create: (input) =>
        unwrap<PublicProfession>({
          method: "POST",
          url: "/v1/professions",
          data: input,
        }),
      update: (id, input) =>
        unwrap<PublicProfession>({
          method: "PATCH",
          url: `/v1/professions/${id}`,
          data: input,
        }),
      remove: (id) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/professions/${id}`,
        }),
    },
    registrationAuthorities: {
      list: () =>
        unwrap<PublicRegistrationAuthority[]>({
          method: "GET",
          url: "/v1/registration-authorities",
        }),
      getById: (id) =>
        unwrap<PublicRegistrationAuthority>({
          method: "GET",
          url: `/v1/registration-authorities/${id}`,
        }),
      create: (input) =>
        unwrap<PublicRegistrationAuthority>({
          method: "POST",
          url: "/v1/registration-authorities",
          data: input,
        }),
      update: (id, input) =>
        unwrap<PublicRegistrationAuthority>({
          method: "PATCH",
          url: `/v1/registration-authorities/${id}`,
          data: input,
        }),
      remove: (id) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/registration-authorities/${id}`,
        }),
    },
    specialties: {
      list: () =>
        unwrap<PublicSpecialty[]>({ method: "GET", url: "/v1/specialties" }),
      getById: (id) =>
        unwrap<PublicSpecialty>({
          method: "GET",
          url: `/v1/specialties/${id}`,
        }),
      create: (input) =>
        unwrap<PublicSpecialty>({
          method: "POST",
          url: "/v1/specialties",
          data: input,
        }),
      update: (id, input) =>
        unwrap<PublicSpecialty>({
          method: "PATCH",
          url: `/v1/specialties/${id}`,
          data: input,
        }),
      remove: (id) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/specialties/${id}`,
        }),
    },
    credentials: {
      list: () =>
        unwrap<PublicCredential[]>({ method: "GET", url: "/v1/credentials" }),
      getById: (id) =>
        unwrap<PublicCredential>({
          method: "GET",
          url: `/v1/credentials/${id}`,
        }),
      create: (input) =>
        unwrap<PublicCredential>({
          method: "POST",
          url: "/v1/credentials",
          data: input,
        }),
      update: (id, input) =>
        unwrap<PublicCredential>({
          method: "PATCH",
          url: `/v1/credentials/${id}`,
          data: input,
        }),
      remove: (id) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/credentials/${id}`,
        }),
    },
    skills: {
      list: () => unwrap<PublicSkill[]>({ method: "GET", url: "/v1/skills" }),
      getById: (id) =>
        unwrap<PublicSkill>({ method: "GET", url: `/v1/skills/${id}` }),
      create: (input) =>
        unwrap<PublicSkill>({ method: "POST", url: "/v1/skills", data: input }),
      update: (id, input) =>
        unwrap<PublicSkill>({
          method: "PATCH",
          url: `/v1/skills/${id}`,
          data: input,
        }),
      remove: (id) => unwrapVoid({ method: "DELETE", url: `/v1/skills/${id}` }),
    },
    professionals: {
      list: (organizationId, params) =>
        unwrap<Paginated<PublicHealthcareProfessional>>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals`,
          params,
        }),
      getById: (organizationId, professionalId) =>
        unwrap<PublicHealthcareProfessionalDetail>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}`,
        }),
      create: (organizationId, input) =>
        unwrap<PublicHealthcareProfessional>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals`,
          data: input,
        }),
      update: (organizationId, professionalId, input) =>
        unwrap<PublicHealthcareProfessional>({
          method: "PATCH",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}`,
          data: input,
        }),
      remove: (organizationId, professionalId) =>
        unwrap<PublicHealthcareProfessional>({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}`,
        }),
      listRegistrations: (organizationId, professionalId) =>
        unwrap<PublicRegistration[]>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/registrations`,
        }),
      addRegistration: (organizationId, professionalId, input) =>
        unwrap<PublicRegistration>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/registrations`,
          data: input,
        }),
      updateRegistration: (
        organizationId,
        professionalId,
        registrationId,
        input,
      ) =>
        unwrap<PublicRegistration>({
          method: "PATCH",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/registrations/${registrationId}`,
          data: input,
        }),
      removeRegistration: (organizationId, professionalId, registrationId) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/registrations/${registrationId}`,
        }),
      approveRegistration: (organizationId, professionalId, registrationId) =>
        unwrap<PublicRegistration>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/registrations/${registrationId}/approve`,
        }),
      rejectRegistration: (organizationId, professionalId, registrationId) =>
        unwrap<PublicRegistration>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/registrations/${registrationId}/reject`,
        }),
      listCredentials: (organizationId, professionalId) =>
        unwrap<PublicProfessionalCredential[]>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/credentials`,
        }),
      addCredential: (organizationId, professionalId, input) =>
        unwrap<PublicProfessionalCredential>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/credentials`,
          data: input,
        }),
      removeCredential: (organizationId, professionalId, credentialLinkId) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/credentials/${credentialLinkId}`,
        }),
      listSkills: (organizationId, professionalId) =>
        unwrap<PublicProfessionalSkill[]>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/skills`,
        }),
      addSkill: (organizationId, professionalId, input) =>
        unwrap<PublicProfessionalSkill>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/skills`,
          data: input,
        }),
      removeSkill: (organizationId, professionalId, skillLinkId) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/skills/${skillLinkId}`,
        }),
      listDocuments: (organizationId, professionalId) =>
        unwrap<PublicDocument[]>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/documents`,
        }),
      addDocument: (organizationId, professionalId, input) =>
        unwrap<PublicDocument>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/documents`,
          data: input,
        }),
      removeDocument: (organizationId, professionalId, documentId) =>
        unwrapVoid({
          method: "DELETE",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/documents/${documentId}`,
        }),
      getAvailability: (organizationId, professionalId) =>
        unwrap<PublicAvailability | null>({
          method: "GET",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/availability`,
        }),
      upsertAvailability: (organizationId, professionalId, input) =>
        unwrap<PublicAvailability>({
          method: "PUT",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/availability`,
          data: input,
        }),
      submitVerification: (organizationId, professionalId) =>
        unwrap<PublicHealthcareProfessionalDetail>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/verification/submit`,
        }),
      approveVerification: (organizationId, professionalId) =>
        unwrap<PublicHealthcareProfessionalDetail>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/verification/approve`,
        }),
      rejectVerification: (organizationId, professionalId, input) =>
        unwrap<PublicHealthcareProfessionalDetail>({
          method: "POST",
          url: `/v1/organizations/${organizationId}/professionals/${professionalId}/verification/reject`,
          data: input,
        }),
    },
  };
}
