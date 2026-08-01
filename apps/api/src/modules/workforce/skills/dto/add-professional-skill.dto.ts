import { IsUUID } from "class-validator";

export class AddProfessionalSkillDto {
  @IsUUID("4")
  skillId!: string;
}
