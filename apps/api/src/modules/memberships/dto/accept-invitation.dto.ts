import { IsString, Length } from "class-validator";

export class AcceptInvitationDto {
  /** 64-char hex token issued at invitation time. */
  @IsString()
  @Length(64, 64)
  token!: string;
}
