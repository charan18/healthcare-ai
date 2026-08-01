import { Body, Controller, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import type {
  CurrentOrganization,
  PublicHealthcareProfessionalDetail,
} from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { RejectVerificationDto } from "./dto/reject-verification.dto";
import { VerificationService } from "./verification.service";

/**
 * Workforce verification state machine endpoints.
 *
 * Nested under organizations/:orgId/professionals/:professionalId/verification.
 *
 * - POST /submit — DRAFT/REJECTED → SUBMITTED (workforce.self OR workforce.verify OR workforce.update)
 * - POST /approve — SUBMITTED/UNDER_REVIEW → VERIFIED (workforce.verify)
 * - POST /reject — SUBMITTED/UNDER_REVIEW → REJECTED (workforce.verify)
 */
@Controller({
  path: "organizations/:orgId/professionals/:professionalId/verification",
  version: "1",
})
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Post("submit")
  @RequirePermissions("workforce.self")
  submit(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
  ): Promise<PublicHealthcareProfessionalDetail> {
    const canVerifyOrUpdateAny =
      context.permissions.includes("workforce.verify") ||
      context.permissions.includes("workforce.update");
    return this.verificationService.submit(
      professionalId,
      context.organizationId,
      currentUser.id,
      canVerifyOrUpdateAny,
    );
  }

  @Post("approve")
  @RequirePermissions("workforce.verify")
  approve(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
  ): Promise<PublicHealthcareProfessionalDetail> {
    return this.verificationService.approve(
      professionalId,
      context.organizationId,
      currentUser.id,
    );
  }

  @Post("reject")
  @RequirePermissions("workforce.verify")
  reject(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Body() dto: RejectVerificationDto,
  ): Promise<PublicHealthcareProfessionalDetail> {
    return this.verificationService.reject(
      professionalId,
      context.organizationId,
      currentUser.id,
      dto.reason,
    );
  }
}
