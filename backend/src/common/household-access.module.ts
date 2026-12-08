import {
  ForbiddenException,
  Global,
  Injectable,
  Module,
  NotFoundException,
} from '@nestjs/common';
import { HouseholdMember, MemberRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HouseholdAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ensures the user belongs to the household and holds one of the allowed roles.
   */
  async verifyMembership(
    householdId: string,
    userId: string,
    allowedRoles?: MemberRole[],
  ): Promise<HouseholdMember> {
    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      select: { id: true },
    });

    if (!household) {
      throw new NotFoundException('Household not found');
    }

    const membership = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: { householdId, userId },
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You do not have access to this household',
      );
    }

    if (allowedRoles && !allowedRoles.includes(membership.role)) {
      throw new ForbiddenException(
        'Insufficient role permissions for this household action',
      );
    }

    return membership;
  }
}

@Global()
@Module({
  providers: [HouseholdAccessService],
  exports: [HouseholdAccessService],
})
export class CommonModule {}
