import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import type {
  AcceptedInvitation,
  ApiErrorResponse,
  ApiResponse,
  CreateOrganizationInput,
  CreatedInvitation,
  HealthReport,
  InvitationPreview,
  InviteMemberInput,
  MembershipStatus,
  Paginated,
  PublicMember,
  PublicOrganization,
  PublicOrganizationSettings,
  PublicPermission,
  PublicRole,
  PublicUser,
  RoleKey,
  UpdateOrganizationInput,
  UpdateOrganizationSettingsInput,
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
    directory: (params?: ListOrganizationsParams) => Promise<Paginated<PublicOrganization>>;
    create: (input: CreateOrganizationInput) => Promise<PublicOrganization>;
    getById: (organizationId: string) => Promise<PublicOrganization>;
    update: (organizationId: string, input: UpdateOrganizationInput) => Promise<PublicOrganization>;
    remove: (organizationId: string) => Promise<PublicOrganization>;
    /** Operational configuration (ADR-0007). */
    getSettings: (organizationId: string) => Promise<PublicOrganizationSettings>;
    updateSettings: (
      organizationId: string,
      input: UpdateOrganizationSettingsInput,
    ) => Promise<PublicOrganizationSettings>;
  };
  members: {
    list: (organizationId: string, params?: ListMembersParams) => Promise<Paginated<PublicMember>>;
    invite: (organizationId: string, input: InviteMemberInput) => Promise<CreatedInvitation>;
    /** Replaces the complete role set of a membership (ADR-0007). */
    setRoles: (
      organizationId: string,
      membershipId: string,
      roles: RoleKey[],
    ) => Promise<PublicMember>;
    deactivate: (organizationId: string, membershipId: string) => Promise<PublicMember>;
    reactivate: (organizationId: string, membershipId: string) => Promise<PublicMember>;
    remove: (organizationId: string, membershipId: string) => Promise<{ membershipId: string }>;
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
}

function defaultRequestId(): string {
  // `crypto.randomUUID` exists in browsers, Node ≥ 19 and React Native
  // (with a polyfill); typed structurally so this package stays
  // environment-agnostic and compiles under any lib configuration.
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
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
    config.headers["x-request-id"] = (options.createRequestId ?? defaultRequestId)();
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

  return {
    http,
    health: {
      check: () => unwrap<HealthReport>({ method: "GET", url: "/v1/health" }),
    },
    users: {
      me: () => unwrap<PublicUser>({ method: "GET", url: "/v1/users/me" }),
      list: (params) => unwrap<Paginated<PublicUser>>({ method: "GET", url: "/v1/users", params }),
      getById: (id) => unwrap<PublicUser>({ method: "GET", url: `/v1/users/${id}` }),
      update: (id, input) =>
        unwrap<PublicUser>({ method: "PATCH", url: `/v1/users/${id}`, data: input }),
    },
    organizations: {
      mine: () => unwrap<PublicOrganization[]>({ method: "GET", url: "/v1/organizations" }),
      directory: (params) =>
        unwrap<Paginated<PublicOrganization>>({
          method: "GET",
          url: "/v1/organizations",
          params: { ...params, scope: "all" },
        }),
      create: (input) =>
        unwrap<PublicOrganization>({ method: "POST", url: "/v1/organizations", data: input }),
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
      permissions: () => unwrap<PublicPermission[]>({ method: "GET", url: "/v1/permissions" }),
    },
  };
}
