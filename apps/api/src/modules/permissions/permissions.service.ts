import { Inject, Injectable } from "@nestjs/common";
import { Redis } from "ioredis";
import type { PermissionKey, PublicPermission } from "@hwp/types";

import { REDIS_CLIENT } from "../../infrastructure/redis/redis.constants";
import { PermissionsRepository } from "./permissions.repository";

const CACHE_PREFIX = "hwp:roleperms:";
const CACHE_TTL_SECONDS = 60;

/**
 * Permission resolution with a short-lived Redis cache.
 *
 * Permissions are granted to ROLES, and role assignments change per
 * request through memberships (ADR-0006) — so caching is keyed by
 * role, and membership changes (invite/assign/suspend) take effect on
 * the very next request without any invalidation. The 60 s TTL bounds
 * staleness after catalog reseeds; `invalidateRole` forces it sooner.
 */
@Injectable()
export class PermissionsService {
  constructor(
    private readonly repository: PermissionsRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async getPermissionsForRole(roleId: string): Promise<Set<PermissionKey>> {
    const cacheKey = `${CACHE_PREFIX}${roleId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached !== null) {
      return new Set(JSON.parse(cached) as PermissionKey[]);
    }

    const permissions = await this.repository.findPermissionKeysForRole(roleId);
    await this.redis.set(
      cacheKey,
      JSON.stringify(permissions),
      "EX",
      CACHE_TTL_SECONDS,
    );
    return new Set(permissions);
  }

  /** Union of the permissions of several roles (active membership + system roles). */
  async getPermissionsForRoles(roleIds: string[]): Promise<Set<PermissionKey>> {
    const sets = await Promise.all(
      roleIds.map((roleId) => this.getPermissionsForRole(roleId)),
    );
    return new Set(sets.flatMap((set) => [...set]));
  }

  /** Full permission catalog (uncached — cheap and rarely called). */
  async listCatalog(): Promise<PublicPermission[]> {
    const permissions = await this.repository.findAll();
    return permissions.map((permission) => ({
      key: permission.key,
      description: permission.description ?? "",
    }));
  }

  async invalidateRole(roleId: string): Promise<void> {
    await this.redis.del(`${CACHE_PREFIX}${roleId}`);
  }
}
