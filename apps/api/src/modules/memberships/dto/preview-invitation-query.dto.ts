import { IsString, Length } from "class-validator";

export class PreviewInvitationQueryDto {
  @IsString()
  @Length(64, 64)
  token!: string;
}
