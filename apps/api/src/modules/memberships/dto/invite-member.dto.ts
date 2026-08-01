import { IsEmail, IsIn, MaxLength } from "class-validator";
import { ROLE_KEYS, type RoleKey } from "@hwp/types";

const ASSIGNABLE_ROLES = Object.values(ROLE_KEYS);

export class InviteMemberDto {
  @IsEmail()
  @MaxLength(320)
  email!: string;

  /** Organization-scoped roles only — enforced in the service layer. */
  @IsIn(ASSIGNABLE_ROLES)
  role!: RoleKey;
}
