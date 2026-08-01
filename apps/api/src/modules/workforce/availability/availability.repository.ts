import { Injectable } from "@nestjs/common";
import type { Availability, AvailabilityStatus, Prisma } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

/** Database access for professional availability. No business logic. */
@Injectable()
export class AvailabilityRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(
    professionalId: string,
    data: {
      status: AvailabilityStatus;
      preferredShift?: string | null;
      preferredDays?: number[];
      maximumWeeklyHours?: number | null;
      minimumNoticeHours?: number | null;
      notes?: string | null;
      updatedBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Availability> {
    const client = tx ?? this.prisma;
    return client.availability.upsert({
      where: { professionalId },
      update: {
        status: data.status,
        ...(data.preferredShift !== undefined
          ? { preferredShift: data.preferredShift }
          : {}),
        ...(data.preferredDays !== undefined
          ? { preferredDays: data.preferredDays as Prisma.InputJsonValue }
          : {}),
        ...(data.maximumWeeklyHours !== undefined
          ? { maximumWeeklyHours: data.maximumWeeklyHours }
          : {}),
        ...(data.minimumNoticeHours !== undefined
          ? { minimumNoticeHours: data.minimumNoticeHours }
          : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        updatedBy: data.updatedBy ?? null,
      },
      create: {
        professionalId,
        status: data.status,
        preferredShift: data.preferredShift ?? null,
        preferredDays: (data.preferredDays ?? []) as Prisma.InputJsonValue,
        maximumWeeklyHours: data.maximumWeeklyHours ?? null,
        minimumNoticeHours: data.minimumNoticeHours ?? null,
        notes: data.notes ?? null,
        updatedBy: data.updatedBy ?? null,
      },
    });
  }

  async findByProfessionalId(
    professionalId: string,
  ): Promise<Availability | null> {
    return this.prisma.availability.findUnique({ where: { professionalId } });
  }
}
