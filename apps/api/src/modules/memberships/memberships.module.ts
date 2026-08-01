import { Global, Module } from "@nestjs/common";

import { InvitationsController } from "./invitations.controller";
import { MembershipsController } from "./memberships.controller";
import { MembershipsRepository } from "./memberships.repository";
import { MembershipsService } from "./memberships.service";

@Global()
@Module({
  controllers: [MembershipsController, InvitationsController],
  providers: [MembershipsRepository, MembershipsService],
  exports: [MembershipsRepository, MembershipsService],
})
export class MembershipsModule {}
