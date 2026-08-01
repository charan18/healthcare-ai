import { Body, Controller, Get, HttpCode, Post, Query } from "@nestjs/common";
import type { AcceptedInvitation, InvitationPreview } from "@hwp/types";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { AcceptInvitationDto } from "./dto/accept-invitation.dto";
import { PreviewInvitationQueryDto } from "./dto/preview-invitation-query.dto";
import { MembershipsService } from "./memberships.service";

/**
 * Invitation endpoints (ADR-0006).
 *
 * The preview is intentionally public: invitees typically have no
 * session yet when they open the acceptance page — the 256-bit token
 * is the bearer secret. Acceptance requires authentication and the
 * session email must match the invited email.
 */
@Controller({ path: "invitations", version: "1" })
export class InvitationsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Public()
  @Get("preview")
  preview(
    @Query() query: PreviewInvitationQueryDto,
  ): Promise<InvitationPreview> {
    return this.membershipsService.preview(query.token);
  }

  @Post("accept")
  @HttpCode(200)
  accept(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: AcceptInvitationDto,
  ): Promise<AcceptedInvitation> {
    return this.membershipsService.accept(
      currentUser.id,
      currentUser.email,
      dto,
    );
  }
}
