import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import type {
  CreatedInvitation,
  CurrentOrganization,
  Paginated,
  PublicMember,
} from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { InviteMemberDto } from "./dto/invite-member.dto";
import { ListMembersQueryDto } from "./dto/list-members-query.dto";
import { SetMemberRolesDto } from "./dto/set-member-roles.dto";
import { MembershipsService } from "./memberships.service";

/**
 * Member administration within the active organization.
 *
 * The organization id in the route is validated against the caller's
 * membership by the OrganizationContextGuard before any handler runs;
 * handlers read it exclusively from the resolved context.
 */
@Controller({ path: "organizations/:orgId/members", version: "1" })
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  /** Creates an invitation. The token is returned exactly once — no e-mail is sent yet. */
  @Post("invitations")
  @RequirePermissions("member.invite")
  invite(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Body() dto: InviteMemberDto,
  ): Promise<CreatedInvitation> {
    return this.membershipsService.invite(
      context.organizationId,
      dto,
      currentUser.id,
    );
  }

  @Get()
  @RequirePermissions("member.read")
  list(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Query() query: ListMembersQueryDto,
  ): Promise<Paginated<PublicMember>> {
    return this.membershipsService.list(context.organizationId, query);
  }

  /**
   * Replaces the complete role set of a membership (ADR-0007) — a
   * membership can hold several roles; effective permissions are their
   * union.
   */
  @Put(":membershipId/roles")
  @RequirePermissions("role.assign")
  setRoles(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("membershipId", ParseUUIDPipe) membershipId: string,
    @Body() dto: SetMemberRolesDto,
  ): Promise<PublicMember> {
    return this.membershipsService.setRoles(
      context.organizationId,
      membershipId,
      dto,
      currentUser.id,
    );
  }

  @Patch(":membershipId/deactivate")
  @RequirePermissions("member.update")
  deactivate(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("membershipId", ParseUUIDPipe) membershipId: string,
  ): Promise<PublicMember> {
    return this.membershipsService.deactivate(
      context.organizationId,
      membershipId,
      currentUser.id,
    );
  }

  @Patch(":membershipId/reactivate")
  @RequirePermissions("member.update")
  reactivate(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("membershipId", ParseUUIDPipe) membershipId: string,
  ): Promise<PublicMember> {
    return this.membershipsService.reactivate(
      context.organizationId,
      membershipId,
      currentUser.id,
    );
  }

  @Delete(":membershipId")
  @HttpCode(200)
  @RequirePermissions("member.remove")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("membershipId", ParseUUIDPipe) membershipId: string,
  ): Promise<{ membershipId: string }> {
    await this.membershipsService.remove(
      context.organizationId,
      membershipId,
      currentUser.id,
    );
    return { membershipId };
  }
}
