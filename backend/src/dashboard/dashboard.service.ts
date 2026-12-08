import { Injectable } from '@nestjs/common';
import { GroceryListStatus, LotStatus } from '@prisma/client';
import { HouseholdAccessService } from '../common/household-access.module';
import { GroceryListsService } from '../grocery-lists/grocery-lists.service';
import { computeExpiryStatus } from '../inventory/inventory.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
    private readonly groceryListsService: GroceryListsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getSummary(householdId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    // Ensure smart alerts are up-to-date whenever the dashboard is loaded
    await this.notificationsService.syncAlerts(householdId, userId);

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
    });

    const [
      items,
      activeLots,
      activeLists,
      recentConsumption,
      unreadNotifications,
      suggestions,
    ] = await Promise.all([
      this.prisma.item.findMany({
        where: { householdId },
        include: {
          inventoryLots: { where: { status: LotStatus.ACTIVE } },
        },
      }),
      this.prisma.inventoryLot.findMany({
        where: { householdId, status: LotStatus.ACTIVE },
        include: { item: true },
        orderBy: { expiresAt: 'asc' },
      }),
      this.prisma.groceryList.findMany({
        where: { householdId, status: GroceryListStatus.ACTIVE },
        include: { entries: true },
      }),
      this.prisma.consumptionEvent.findMany({
        where: { householdId },
        include: {
          item: { select: { id: true, name: true, category: true } },
          user: { select: { id: true, name: true } },
        },
        orderBy: { consumedAt: 'desc' },
        take: 8,
      }),
      this.prisma.notification.findMany({
        where: { householdId, isRead: false },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.groceryListsService.getRestockSuggestions(householdId, userId),
    ]);

    const now = new Date();
    const lowStockItems = [];
    const categoryTotals: Record<string, number> = {};

    for (const item of items) {
      const totalQty = item.inventoryLots.reduce(
        (sum, l) => sum + Number(l.quantity),
        0,
      );
      categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + 1;

      if (totalQty <= Number(item.minThreshold)) {
        lowStockItems.push({
          id: item.id,
          name: item.name,
          category: item.category,
          defaultUnit: item.defaultUnit,
          currentQuantity: totalQty,
          minThreshold: Number(item.minThreshold),
          targetQuantity: Number(item.targetQuantity),
        });
      }
    }

    const expiringLots = [];
    const expiredLots = [];
    let totalInventoryValue = 0;

    for (const lot of activeLots) {
      const qty = Number(lot.quantity);
      if (lot.unitPrice !== null) {
        totalInventoryValue += qty * Number(lot.unitPrice);
      }

      const { expiryStatus, daysUntilExpiry } = computeExpiryStatus(
        lot.expiresAt,
        household.expiryAlertDays,
        now,
      );

      const serialized = {
        id: lot.id,
        itemId: lot.itemId,
        itemName: lot.item.name,
        category: lot.item.category,
        quantity: qty,
        unit: lot.unit,
        storageLocation: lot.storageLocation,
        expiresAt: lot.expiresAt,
        expiryStatus,
        daysUntilExpiry,
      };

      if (expiryStatus === 'EXPIRED') {
        expiredLots.push(serialized);
      } else if (expiryStatus === 'EXPIRING_SOON') {
        expiringLots.push(serialized);
      }
    }

    const pendingGroceryItems = activeLists.reduce(
      (sum, list) => sum + list.entries.filter((e) => !e.isPurchased).length,
      0,
    );

    return {
      household: {
        id: household.id,
        name: household.name,
        type: household.type,
        currency: household.currency,
        expiryAlertDays: household.expiryAlertDays,
      },
      stats: {
        totalCatalogItems: items.length,
        activeStockLots: activeLots.length,
        lowStockCount: lowStockItems.length,
        expiringSoonCount: expiringLots.length,
        expiredCount: expiredLots.length,
        activeGroceryLists: activeLists.length,
        pendingGroceryItems,
        unreadNotificationsCount: unreadNotifications.length,
        estimatedInventoryValue: Number(totalInventoryValue.toFixed(2)),
      },
      lowStockItems: lowStockItems.slice(0, 8),
      expiringLots: [...expiredLots, ...expiringLots].slice(0, 8),
      suggestions: suggestions.slice(0, 8),
      unreadNotifications,
      recentConsumption: recentConsumption.map((c) => ({
        ...c,
        quantity: Number(c.quantity),
      })),
      categoryBreakdown: Object.entries(categoryTotals).map(
        ([category, count]) => ({ category, count }),
      ),
    };
  }
}
