import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { HouseholdType, MemberRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import { HouseholdAccessService } from '../common/household-access.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddMemberDto,
  CreateHouseholdDto,
  JoinHouseholdDto,
  UpdateHouseholdDto,
  UpdateMemberRoleDto,
} from './dto/household.dto';

@Injectable()
export class HouseholdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
  ) {}

  async create(userId: string, dto: CreateHouseholdDto) {
    const inviteCode = randomBytes(4).toString('hex').toUpperCase();

    return this.prisma.household.create({
      data: {
        name: dto.name.trim(),
        type: dto.type ?? HouseholdType.HOUSEHOLD,
        currency: dto.currency?.trim().toUpperCase() || 'USD',
        expiryAlertDays: dto.expiryAlertDays ?? 5,
        inviteCode,
        members: {
          create: {
            userId,
            role: MemberRole.OWNER,
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
        },
      },
    });
  }

  async findAllForUser(userId: string) {
    const memberships = await this.prisma.householdMember.findMany({
      where: { userId },
      include: {
        household: {
          include: {
            _count: {
              select: {
                members: true,
                items: true,
                inventoryLots: true,
                groceryLists: true,
              },
            },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return memberships.map((m) => ({
      ...m.household,
      myRole: m.role,
      joinedAt: m.joinedAt,
    }));
  }

  async findOne(householdId: string, userId: string) {
    const membership = await this.access.verifyMembership(householdId, userId);

    const household = await this.prisma.household.findUnique({
      where: { id: householdId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true, avatarUrl: true },
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
        _count: {
          select: {
            items: true,
            inventoryLots: true,
            groceryLists: true,
            recipes: true,
          },
        },
      },
    });

    return {
      ...household,
      myRole: membership.role,
    };
  }

  async update(householdId: string, userId: string, dto: UpdateHouseholdDto) {
    await this.access.verifyMembership(householdId, userId, [
      MemberRole.OWNER,
      MemberRole.ADMIN,
    ]);

    return this.prisma.household.update({
      where: { id: householdId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.currency !== undefined
          ? { currency: dto.currency.trim().toUpperCase() }
          : {}),
        ...(dto.expiryAlertDays !== undefined
          ? { expiryAlertDays: dto.expiryAlertDays }
          : {}),
      },
    });
  }

  async joinByCode(userId: string, dto: JoinHouseholdDto) {
    const code = dto.inviteCode.trim().toUpperCase();
    const household = await this.prisma.household.findUnique({
      where: { inviteCode: code },
    });

    if (!household) {
      throw new NotFoundException('Invalid household invite code');
    }

    const existing = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: { householdId: household.id, userId },
      },
    });

    if (existing) {
      throw new ConflictException('You are already a member of this household');
    }

    await this.prisma.householdMember.create({
      data: {
        householdId: household.id,
        userId,
        role: MemberRole.MEMBER,
      },
    });

    return this.findOne(household.id, userId);
  }

  async addMember(householdId: string, userId: string, dto: AddMemberDto) {
    await this.access.verifyMembership(householdId, userId, [
      MemberRole.OWNER,
      MemberRole.ADMIN,
    ]);

    const targetUser = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true, name: true, email: true, avatarUrl: true },
    });

    if (!targetUser) {
      throw new NotFoundException(
        'No registered user found with that email address',
      );
    }

    const existing = await this.prisma.householdMember.findUnique({
      where: {
        householdId_userId: { householdId, userId: targetUser.id },
      },
    });

    if (existing) {
      throw new ConflictException('User is already a member of this household');
    }

    const role =
      dto.role === MemberRole.OWNER ? MemberRole.ADMIN : (dto.role ?? MemberRole.MEMBER);

    return this.prisma.householdMember.create({
      data: {
        householdId,
        userId: targetUser.id,
        role,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });
  }

  async updateMemberRole(
    householdId: string,
    memberId: string,
    userId: string,
    dto: UpdateMemberRoleDto,
  ) {
    await this.access.verifyMembership(householdId, userId, [MemberRole.OWNER]);

    const member = await this.prisma.householdMember.findFirst({
      where: { id: memberId, householdId },
    });

    if (!member) {
      throw new NotFoundException('Household member not found');
    }

    if (member.userId === userId && dto.role !== MemberRole.OWNER) {
      throw new BadRequestException(
        'Owner cannot demote themselves; transfer ownership first',
      );
    }

    return this.prisma.householdMember.update({
      where: { id: member.id },
      data: { role: dto.role },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });
  }

  async removeMember(householdId: string, memberId: string, userId: string) {
    const actor = await this.access.verifyMembership(householdId, userId);

    const target = await this.prisma.householdMember.findFirst({
      where: { id: memberId, householdId },
    });

    if (!target) {
      throw new NotFoundException('Household member not found');
    }

    const isSelf = target.userId === userId;
    if (!isSelf && actor.role === MemberRole.MEMBER) {
      throw new BadRequestException('Only owners or admins can remove members');
    }

    if (target.role === MemberRole.OWNER) {
      const ownerCount = await this.prisma.householdMember.count({
        where: { householdId, role: MemberRole.OWNER },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException(
          'Cannot remove the last owner of the household',
        );
      }
    }

    await this.prisma.householdMember.delete({ where: { id: target.id } });
    return { removed: true };
  }
}
