import { ArrayMinSize, ArrayUnique, IsIn } from "class-validator";
import { ROLE_KEYS, type RoleKey } from "@hwp/types";

const ASSIGNABLE_ROLES = Object.values(ROLE_KEYS);

export class SetMemberRolesDto {
  /**
   * The complete role set of the membership — at least one role.
   * Organization-scoped roles only — enforced in the service layer.
   */
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(ASSIGNABLE_ROLES, { each: true })
  roles!: RoleKey[];
}
