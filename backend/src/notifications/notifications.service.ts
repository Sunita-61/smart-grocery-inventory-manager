import { Injectable, NotFoundException } from '@nestjs/common';
import { LotStatus, NotificationType } from '@prisma/client';
import { HouseholdAccessService } from '../common/household-access.module';
import { computeExpiryStatus } from '../inventory/inventory.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
  ) {}

  async list(householdId: string, userId: string, unreadOnly = false) {
    await this.access.verifyMembership(householdId, userId);

    return this.prisma.notification.findMany({
      where: {
        householdId,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async syncAlerts(householdId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
      select: { expiryAlertDays: true },
    });

    const [items, existingUnread] = await Promise.all([
      this.prisma.item.findMany({
        where: { householdId },
        include: {
          inventoryLots: { where: { status: LotStatus.ACTIVE } },
        },
      }),
      this.prisma.notification.findMany({
        where: { householdId, isRead: false },
        select: { type: true, relatedItemId: true },
      }),
    ]);

    const unreadKeys = new Set(
      existingUnread.map((n) => `${n.type}:${n.relatedItemId ?? ''}`),
    );

    const toCreate: Array<{
      householdId: string;
      type: NotificationType;
      title: string;
      message: string;
      relatedItemId: string;
    }> = [];

    const now = new Date();

    for (const item of items) {
      const totalQty = item.inventoryLots.reduce(
        (sum, l) => sum + Number(l.quantity),
        0,
      );
      const minThreshold = Number(item.minThreshold);

      if (totalQty <= minThreshold) {
        const key = `${NotificationType.LOW_STOCK}:${item.id}`;
        if (!unreadKeys.has(key)) {
          unreadKeys.add(key);
          toCreate.push({
            householdId,
            type: NotificationType.LOW_STOCK,
            title: `Low stock: ${item.name}`,
            message: `${item.name} has ${totalQty} ${item.defaultUnit} remaining (threshold: ${minThreshold}).`,
            relatedItemId: item.id,
          });
        }
      }

      for (const lot of item.inventoryLots) {
        const { expiryStatus, daysUntilExpiry } = computeExpiryStatus(
          lot.expiresAt,
          household.expiryAlertDays,
          now,
        );
        if (expiryStatus === 'EXPIRED') {
          const key = `${NotificationType.EXPIRED}:${item.id}`;
          if (!unreadKeys.has(key)) {
            unreadKeys.add(key);
            toCreate.push({
              householdId,
              type: NotificationType.EXPIRED,
              title: `Expired item: ${item.name}`,
              message: `${Number(lot.quantity)} ${lot.unit} of ${item.name} in ${lot.storageLocation} has expired.`,
              relatedItemId: item.id,
            });
          }
        } else if (expiryStatus === 'EXPIRING_SOON') {
          const key = `${NotificationType.EXPIRING_SOON}:${item.id}`;
          if (!unreadKeys.has(key)) {
            unreadKeys.add(key);
            toCreate.push({
              householdId,
              type: NotificationType.EXPIRING_SOON,
              title: `Expiring soon: ${item.name}`,
              message: `${Number(lot.quantity)} ${lot.unit} of ${item.name} expires in ${daysUntilExpiry} day(s).`,
              relatedItemId: item.id,
            });
          }
        }
      }
    }

    if (toCreate.length > 0) {
      await this.prisma.notification.createMany({ data: toCreate });
    }

    return { createdCount: toCreate.length };
  }

  async markRead(householdId: string, notificationId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, householdId },
    });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async markAllRead(householdId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const res = await this.prisma.notification.updateMany({
      where: { householdId, isRead: false },
      data: { isRead: true },
    });
    return { updatedCount: res.count };
  }
}
