import { Injectable, NotFoundException } from '@nestjs/common';
import {
  GroceryListStatus,
  ItemCategory,
  LotStatus,
  UnitType,
} from '@prisma/client';
import { HouseholdAccessService } from '../common/household-access.module';
import { computeExpiryStatus } from '../inventory/inventory.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateGroceryEntryDto,
  CreateGroceryListDto,
  PopulateSuggestionsDto,
  UpdateGroceryEntryDto,
  UpdateGroceryListDto,
} from './dto/grocery-list.dto';

export interface RestockSuggestion {
  itemId: string;
  name: string;
  category: ItemCategory;
  unit: UnitType;
  currentStock: number;
  minThreshold: number;
  targetQuantity: number;
  suggestedQuantity: number;
  dailyConsumptionRate: number;
  estimatedDaysRemaining: number | null;
  reason: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'HIGH_CONSUMPTION' | 'EXPIRING_REPLACEMENT';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedUnitPrice: number | null;
  estimatedTotalCost: number | null;
  alreadyOnActiveList: boolean;
}

@Injectable()
export class GroceryListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
  ) {}

  async findAll(householdId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const lists = await this.prisma.groceryList.findMany({
      where: { householdId },
      include: {
        createdBy: { select: { id: true, name: true } },
        entries: {
          orderBy: [{ isPurchased: 'asc' }, { createdAt: 'asc' }],
        },
      },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });

    return lists.map((list) => this.serializeList(list));
  }

  async findOne(householdId: string, listId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const list = await this.prisma.groceryList.findFirst({
      where: { id: listId, householdId },
      include: {
        createdBy: { select: { id: true, name: true } },
        entries: {
          orderBy: [{ isPurchased: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!list) {
      throw new NotFoundException('Grocery list not found');
    }

    return this.serializeList(list);
  }

  async create(
    householdId: string,
    userId: string,
    dto: CreateGroceryListDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const list = await this.prisma.groceryList.create({
      data: {
        householdId,
        createdById: userId,
        title: dto.title.trim(),
        notes: dto.notes?.trim(),
        scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        entries: true,
      },
    });

    return this.serializeList(list);
  }

  async update(
    householdId: string,
    listId: string,
    userId: string,
    dto: UpdateGroceryListDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const existing = await this.prisma.groceryList.findFirst({
      where: { id: listId, householdId },
    });
    if (!existing) {
      throw new NotFoundException('Grocery list not found');
    }

    const updated = await this.prisma.groceryList.update({
      where: { id: listId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.scheduledFor !== undefined
          ? {
              scheduledFor: dto.scheduledFor
                ? new Date(dto.scheduledFor)
                : null,
            }
          : {}),
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        entries: {
          orderBy: [{ isPurchased: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    return this.serializeList(updated);
  }

  async remove(householdId: string, listId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const existing = await this.prisma.groceryList.findFirst({
      where: { id: listId, householdId },
    });
    if (!existing) {
      throw new NotFoundException('Grocery list not found');
    }

    await this.prisma.groceryList.delete({ where: { id: listId } });
    return { deleted: true };
  }

  async addEntry(
    householdId: string,
    listId: string,
    userId: string,
    dto: CreateGroceryEntryDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const list = await this.prisma.groceryList.findFirst({
      where: { id: listId, householdId },
    });
    if (!list) {
      throw new NotFoundException('Grocery list not found');
    }

    let linkedItemId = dto.itemId ?? null;
    if (!linkedItemId) {
      const matchedItem = await this.prisma.item.findFirst({
        where: {
          householdId,
          name: { equals: dto.name.trim(), mode: 'insensitive' },
        },
        select: { id: true },
      });
      linkedItemId = matchedItem?.id ?? null;
    }

    const entry = await this.prisma.groceryEntry.create({
      data: {
        groceryListId: listId,
        itemId: linkedItemId,
        name: dto.name.trim(),
        category: dto.category ?? ItemCategory.OTHER,
        quantity: dto.quantity,
        unit: dto.unit ?? UnitType.PCS,
        estimatedPrice: dto.estimatedPrice,
        notes: dto.notes?.trim(),
      },
    });

    return this.serializeEntry(entry);
  }

  async updateEntry(
    householdId: string,
    listId: string,
    entryId: string,
    userId: string,
    dto: UpdateGroceryEntryDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const entry = await this.prisma.groceryEntry.findFirst({
      where: {
        id: entryId,
        groceryListId: listId,
        groceryList: { householdId },
      },
    });

    if (!entry) {
      throw new NotFoundException('Grocery entry not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextPurchased =
        dto.isPurchased !== undefined ? dto.isPurchased : entry.isPurchased;

      let addedToInventory = entry.addedToInventory;
      let itemId = entry.itemId;

      if (nextPurchased && dto.addToInventory && !entry.addedToInventory) {
        let item = itemId
          ? await tx.item.findFirst({ where: { id: itemId, householdId } })
          : await tx.item.findFirst({
              where: {
                householdId,
                name: { equals: dto.name?.trim() || entry.name, mode: 'insensitive' },
              },
            });

        if (!item) {
          item = await tx.item.create({
            data: {
              householdId,
              name: dto.name?.trim() || entry.name,
              category: dto.category ?? entry.category,
              defaultUnit: dto.unit ?? entry.unit,
              minThreshold: 1,
              targetQuantity: Math.max(2, Number(dto.quantity ?? entry.quantity)),
            },
          });
        }

        itemId = item.id;
        const qty = dto.quantity ?? Number(entry.quantity);
        const unit = dto.unit ?? entry.unit;
        const unitPrice =
          dto.actualPrice ??
          dto.estimatedPrice ??
          (entry.actualPrice !== null
            ? Number(entry.actualPrice)
            : entry.estimatedPrice !== null
              ? Number(entry.estimatedPrice)
              : undefined);

        const purchasedAt = new Date();
        let expiresAt: Date | null = dto.expiresAt
          ? new Date(dto.expiresAt)
          : null;
        if (!expiresAt && item.defaultShelfLifeDays) {
          expiresAt = new Date(
            purchasedAt.getTime() +
              item.defaultShelfLifeDays * 24 * 60 * 60 * 1000,
          );
        }

        await tx.inventoryLot.create({
          data: {
            householdId,
            itemId: item.id,
            quantity: qty,
            initialQuantity: qty,
            unit,
            unitPrice,
            storageLocation: dto.storageLocation?.trim() || 'Pantry',
            purchasedAt,
            expiresAt,
            status: LotStatus.ACTIVE,
          },
        });

        if (unitPrice !== undefined) {
          await tx.priceHistory.create({
            data: {
              householdId,
              itemId: item.id,
              price: unitPrice,
              quantity: qty,
              unit,
            },
          });
        }

        addedToInventory = true;
      }

      return tx.groceryEntry.update({
        where: { id: entryId },
        data: {
          itemId,
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
          ...(dto.estimatedPrice !== undefined
            ? { estimatedPrice: dto.estimatedPrice }
            : {}),
          ...(dto.actualPrice !== undefined
            ? { actualPrice: dto.actualPrice }
            : {}),
          isPurchased: nextPurchased,
          purchasedAt: nextPurchased
            ? (entry.purchasedAt ?? new Date())
            : null,
          addedToInventory,
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        },
      });
    });

    return this.serializeEntry(updated);
  }

  async removeEntry(
    householdId: string,
    listId: string,
    entryId: string,
    userId: string,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const entry = await this.prisma.groceryEntry.findFirst({
      where: {
        id: entryId,
        groceryListId: listId,
        groceryList: { householdId },
      },
    });

    if (!entry) {
      throw new NotFoundException('Grocery entry not found');
    }

    await this.prisma.groceryEntry.delete({ where: { id: entryId } });
    return { deleted: true };
  }

  async getRestockSuggestions(
    householdId: string,
    userId: string,
  ): Promise<RestockSuggestion[]> {
    await this.access.verifyMembership(householdId, userId);

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
      select: { expiryAlertDays: true },
    });

    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

    const [items, activeEntries, recentConsumption] = await Promise.all([
      this.prisma.item.findMany({
        where: { householdId },
        include: {
          inventoryLots: {
            where: { status: LotStatus.ACTIVE },
          },
          priceHistories: {
            orderBy: { recordedAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.groceryEntry.findMany({
        where: {
          isPurchased: false,
          groceryList: {
            householdId,
            status: GroceryListStatus.ACTIVE,
          },
        },
        select: { itemId: true, name: true },
      }),
      this.prisma.consumptionEvent.groupBy({
        by: ['itemId'],
        where: {
          householdId,
          consumedAt: { gte: fourteenDaysAgo },
        },
        _sum: { quantity: true },
      }),
    ]);

    const consumptionMap = new Map<string, number>();
    for (const row of recentConsumption) {
      consumptionMap.set(row.itemId, Number(row._sum.quantity ?? 0));
    }

    const activeItemIds = new Set(
      activeEntries.map((e) => e.itemId).filter(Boolean) as string[],
    );
    const activeNames = new Set(
      activeEntries.map((e) => e.name.toLowerCase()),
    );

    const now = new Date();
    const suggestions: RestockSuggestion[] = [];

    for (const item of items) {
      const currentStock = item.inventoryLots.reduce(
        (sum, lot) => sum + Number(lot.quantity),
        0,
      );
      const expiringSoonQty = item.inventoryLots.reduce((sum, lot) => {
        const status = computeExpiryStatus(
          lot.expiresAt,
          household.expiryAlertDays,
          now,
        ).expiryStatus;
        return status === 'EXPIRED' || status === 'EXPIRING_SOON'
          ? sum + Number(lot.quantity)
          : sum;
      }, 0);

      const minThreshold = Number(item.minThreshold);
      const targetQuantity = Math.max(
        Number(item.targetQuantity),
        minThreshold * 2,
      );
      const consumed14d = consumptionMap.get(item.id) ?? 0;
      const dailyConsumptionRate = Number((consumed14d / 14).toFixed(3));
      const estimatedDaysRemaining =
        dailyConsumptionRate > 0
          ? Number((currentStock / dailyConsumptionRate).toFixed(1))
          : null;

      let reason: RestockSuggestion['reason'] | null = null;
      let priority: RestockSuggestion['priority'] = 'LOW';

      if (currentStock <= 0) {
        reason = 'OUT_OF_STOCK';
        priority = 'HIGH';
      } else if (currentStock <= minThreshold) {
        reason = 'LOW_STOCK';
        priority = 'HIGH';
      } else if (
        estimatedDaysRemaining !== null &&
        estimatedDaysRemaining <= 4
      ) {
        reason = 'HIGH_CONSUMPTION';
        priority = 'MEDIUM';
      } else if (
        expiringSoonQty > 0 &&
        currentStock - expiringSoonQty <= minThreshold
      ) {
        reason = 'EXPIRING_REPLACEMENT';
        priority = 'MEDIUM';
      }

      if (!reason) continue;

      const weeklyDemand = dailyConsumptionRate * 7;
      const desiredStock = Math.max(targetQuantity, weeklyDemand);
      const suggestedQuantity = Number(
        Math.max(1, desiredStock - Math.max(0, currentStock - expiringSoonQty)).toFixed(2),
      );
      const latestPrice = item.priceHistories[0]
        ? Number(item.priceHistories[0].price)
        : null;

      suggestions.push({
        itemId: item.id,
        name: item.name,
        category: item.category,
        unit: item.defaultUnit,
        currentStock,
        minThreshold,
        targetQuantity,
        suggestedQuantity,
        dailyConsumptionRate,
        estimatedDaysRemaining,
        reason,
        priority,
        estimatedUnitPrice: latestPrice,
        estimatedTotalCost:
          latestPrice !== null
            ? Number((latestPrice * suggestedQuantity).toFixed(2))
            : null,
        alreadyOnActiveList:
          activeItemIds.has(item.id) ||
          activeNames.has(item.name.toLowerCase()),
      });
    }

    const priorityWeight = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return suggestions.sort(
      (a, b) => priorityWeight[a.priority] - priorityWeight[b.priority],
    );
  }

  async populateSuggestions(
    householdId: string,
    listId: string,
    userId: string,
    dto: PopulateSuggestionsDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const list = await this.prisma.groceryList.findFirst({
      where: { id: listId, householdId },
      include: { entries: true },
    });

    if (!list) {
      throw new NotFoundException('Grocery list not found');
    }

    const suggestions = await this.getRestockSuggestions(householdId, userId);
    const existingItemIds = new Set(
      list.entries
        .filter((e) => !e.isPurchased && e.itemId)
        .map((e) => e.itemId as string),
    );
    const existingNames = new Set(
      list.entries
        .filter((e) => !e.isPurchased)
        .map((e) => e.name.toLowerCase()),
    );

    const selected = suggestions.filter((s) => {
      if (dto.itemIds && dto.itemIds.length > 0 && !dto.itemIds.includes(s.itemId)) {
        return false;
      }
      return (
        !existingItemIds.has(s.itemId) &&
        !existingNames.has(s.name.toLowerCase())
      );
    });

    if (selected.length === 0) {
      return { addedCount: 0, entries: [] };
    }

    const created = await this.prisma.$transaction(
      selected.map((s) =>
        this.prisma.groceryEntry.create({
          data: {
            groceryListId: listId,
            itemId: s.itemId,
            name: s.name,
            category: s.category,
            quantity: s.suggestedQuantity,
            unit: s.unit,
            estimatedPrice: s.estimatedUnitPrice,
            isAutoSuggested: true,
            notes: `Auto-suggested (${s.reason.replace('_', ' ').toLowerCase()})`,
          },
        }),
      ),
    );

    return {
      addedCount: created.length,
      entries: created.map((e) => this.serializeEntry(e)),
    };
  }

  private serializeEntry(entry: {
    id: string;
    groceryListId: string;
    itemId: string | null;
    name: string;
    category: ItemCategory;
    quantity: unknown;
    unit: UnitType;
    estimatedPrice: unknown;
    actualPrice: unknown;
    isPurchased: boolean;
    purchasedAt: Date | null;
    addedToInventory: boolean;
    isAutoSuggested: boolean;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...entry,
      quantity: Number(entry.quantity),
      estimatedPrice:
        entry.estimatedPrice !== null ? Number(entry.estimatedPrice) : null,
      actualPrice:
        entry.actualPrice !== null ? Number(entry.actualPrice) : null,
    };
  }

  private serializeList(list: {
    id: string;
    householdId: string;
    createdById: string | null;
    title: string;
    status: GroceryListStatus;
    notes: string | null;
    scheduledFor: Date | null;
    createdAt: Date;
    updatedAt: Date;
    createdBy: { id: string; name: string } | null;
    entries: Array<Parameters<GroceryListsService['serializeEntry']>[0]>;
  }) {
    const entries = list.entries.map((e) => this.serializeEntry(e));
    const totalCount = entries.length;
    const purchasedCount = entries.filter((e) => e.isPurchased).length;
    const estimatedTotal = entries.reduce(
      (sum, e) => sum + (e.estimatedPrice ?? 0) * e.quantity,
      0,
    );

    return {
      ...list,
      entries,
      totalCount,
      purchasedCount,
      estimatedTotal: Number(estimatedTotal.toFixed(2)),
    };
  }
}
