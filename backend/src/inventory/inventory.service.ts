import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ItemCategory,
  LotStatus,
  NotificationType,
  Prisma,
  UnitType,
} from '@prisma/client';
import { HouseholdAccessService } from '../common/household-access.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  ConsumeInventoryDto,
  CreateInventoryLotDto,
  UpdateInventoryLotDto,
} from './dto/inventory.dto';

export type ExpiryStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'FRESH' | 'NO_EXPIRY';

export function computeExpiryStatus(
  expiresAt: Date | null,
  alertDays: number,
  now = new Date(),
): { expiryStatus: ExpiryStatus; daysUntilExpiry: number | null } {
  if (!expiresAt) {
    return { expiryStatus: 'NO_EXPIRY', daysUntilExpiry: null };
  }

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const startOfExpiry = new Date(
    expiresAt.getFullYear(),
    expiresAt.getMonth(),
    expiresAt.getDate(),
  );
  const diffDays = Math.ceil(
    (startOfExpiry.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays < 0) {
    return { expiryStatus: 'EXPIRED', daysUntilExpiry: diffDays };
  }
  if (diffDays <= alertDays) {
    return { expiryStatus: 'EXPIRING_SOON', daysUntilExpiry: diffDays };
  }
  return { expiryStatus: 'FRESH', daysUntilExpiry: diffDays };
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
  ) {}

  async getInventory(
    householdId: string,
    userId: string,
    filters?: {
      status?: LotStatus;
      category?: ItemCategory;
      search?: string;
      expiryStatus?: ExpiryStatus;
      storageLocation?: string;
    },
  ) {
    await this.access.verifyMembership(householdId, userId);

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
      select: { expiryAlertDays: true },
    });

    const where: Prisma.InventoryLotWhereInput = {
      householdId,
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.storageLocation
        ? {
            storageLocation: {
              equals: filters.storageLocation,
              mode: 'insensitive',
            },
          }
        : {}),
      item: {
        ...(filters?.category ? { category: filters.category } : {}),
        ...(filters?.search
          ? { name: { contains: filters.search.trim(), mode: 'insensitive' } }
          : {}),
      },
    };

    const lots = await this.prisma.inventoryLot.findMany({
      where,
      include: {
        item: true,
      },
      orderBy: [{ expiresAt: 'asc' }, { createdAt: 'desc' }],
    });

    const now = new Date();
    const mappedLots = lots
      .map((lot) => {
        const expiryInfo = computeExpiryStatus(
          lot.expiresAt,
          household.expiryAlertDays,
          now,
        );
        return {
          ...lot,
          quantity: Number(lot.quantity),
          initialQuantity: Number(lot.initialQuantity),
          unitPrice: lot.unitPrice !== null ? Number(lot.unitPrice) : null,
          item: {
            ...lot.item,
            minThreshold: Number(lot.item.minThreshold),
            targetQuantity: Number(lot.item.targetQuantity),
          },
          ...expiryInfo,
        };
      })
      .filter((lot) =>
        filters?.expiryStatus
          ? lot.expiryStatus === filters.expiryStatus
          : true,
      );

    return {
      expiryAlertDays: household.expiryAlertDays,
      lots: mappedLots,
    };
  }

  async addLot(
    householdId: string,
    userId: string,
    dto: CreateInventoryLotDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    if (!dto.itemId && (!dto.itemName || dto.itemName.trim().length === 0)) {
      throw new BadRequestException(
        'Either itemId or itemName must be provided',
      );
    }

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
      select: { expiryAlertDays: true },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      let item = dto.itemId
        ? await tx.item.findFirst({
            where: { id: dto.itemId, householdId },
          })
        : await tx.item.findFirst({
            where: {
              householdId,
              name: { equals: dto.itemName!.trim(), mode: 'insensitive' },
            },
          });

      if (dto.itemId && !item) {
        throw new NotFoundException('Catalog item not found in this household');
      }

      if (!item) {
        item = await tx.item.create({
          data: {
            householdId,
            name: dto.itemName!.trim(),
            category: dto.category ?? ItemCategory.OTHER,
            defaultUnit: dto.unit ?? UnitType.PCS,
            minThreshold: dto.minThreshold ?? 1,
            targetQuantity: dto.targetQuantity ?? Math.max(2, dto.quantity),
          },
        });
      }

      const purchasedAt = dto.purchasedAt
        ? new Date(dto.purchasedAt)
        : new Date();
      let expiresAt: Date | null = dto.expiresAt
        ? new Date(dto.expiresAt)
        : null;

      if (!expiresAt && item.defaultShelfLifeDays) {
        expiresAt = new Date(
          purchasedAt.getTime() +
            item.defaultShelfLifeDays * 24 * 60 * 60 * 1000,
        );
      }

      const unit = dto.unit ?? item.defaultUnit;
      const lot = await tx.inventoryLot.create({
        data: {
          householdId,
          itemId: item.id,
          quantity: dto.quantity,
          initialQuantity: dto.quantity,
          unit,
          unitPrice: dto.unitPrice,
          storageLocation: dto.storageLocation?.trim() || 'Pantry',
          purchasedAt,
          expiresAt,
          status: LotStatus.ACTIVE,
          notes: dto.notes?.trim(),
        },
        include: { item: true },
      });

      if (dto.unitPrice !== undefined) {
        await tx.priceHistory.create({
          data: {
            householdId,
            itemId: item.id,
            price: dto.unitPrice,
            quantity: dto.quantity,
            unit,
            storeName: dto.storeName?.trim(),
          },
        });
      }

      return lot;
    });

    const expiryInfo = computeExpiryStatus(
      result.expiresAt,
      household.expiryAlertDays,
    );

    return {
      ...result,
      quantity: Number(result.quantity),
      initialQuantity: Number(result.initialQuantity),
      unitPrice: result.unitPrice !== null ? Number(result.unitPrice) : null,
      item: {
        ...result.item,
        minThreshold: Number(result.item.minThreshold),
        targetQuantity: Number(result.item.targetQuantity),
      },
      ...expiryInfo,
    };
  }

  async updateLot(
    householdId: string,
    lotId: string,
    userId: string,
    dto: UpdateInventoryLotDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const existing = await this.prisma.inventoryLot.findFirst({
      where: { id: lotId, householdId },
    });

    if (!existing) {
      throw new NotFoundException('Inventory lot not found');
    }

    const household = await this.prisma.household.findUniqueOrThrow({
      where: { id: householdId },
      select: { expiryAlertDays: true },
    });

    let nextStatus = dto.status ?? existing.status;
    if (dto.quantity !== undefined && dto.quantity <= 0 && !dto.status) {
      nextStatus = LotStatus.CONSUMED;
    }

    const updated = await this.prisma.inventoryLot.update({
      where: { id: lotId },
      data: {
        ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
        ...(dto.unitPrice !== undefined ? { unitPrice: dto.unitPrice } : {}),
        ...(dto.storageLocation !== undefined
          ? { storageLocation: dto.storageLocation.trim() }
          : {}),
        ...(dto.expiresAt !== undefined
          ? { expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null }
          : {}),
        status: nextStatus,
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
      include: { item: true },
    });

    const expiryInfo = computeExpiryStatus(
      updated.expiresAt,
      household.expiryAlertDays,
    );

    return {
      ...updated,
      quantity: Number(updated.quantity),
      initialQuantity: Number(updated.initialQuantity),
      unitPrice: updated.unitPrice !== null ? Number(updated.unitPrice) : null,
      item: {
        ...updated.item,
        minThreshold: Number(updated.item.minThreshold),
        targetQuantity: Number(updated.item.targetQuantity),
      },
      ...expiryInfo,
    };
  }

  async consume(
    householdId: string,
    userId: string,
    dto: ConsumeInventoryDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const item = await this.prisma.item.findFirst({
      where: { id: dto.itemId, householdId },
    });

    if (!item) {
      throw new NotFoundException('Item not found in this household');
    }

    const activeLots = await this.prisma.inventoryLot.findMany({
      where: {
        householdId,
        itemId: dto.itemId,
        status: LotStatus.ACTIVE,
        ...(dto.lotId ? { id: dto.lotId } : {}),
      },
      orderBy: [{ expiresAt: 'asc' }, { purchasedAt: 'asc' }],
    });

    const totalAvailable = activeLots.reduce(
      (sum, lot) => sum + Number(lot.quantity),
      0,
    );

    if (activeLots.length === 0 || totalAvailable < dto.quantity) {
      throw new BadRequestException(
        `Insufficient stock for ${item.name}. Available: ${totalAvailable}, requested: ${dto.quantity}`,
      );
    }

    const reason = dto.reason?.trim() || 'USED';

    const consumptionResult = await this.prisma.$transaction(async (tx) => {
      let remainingToConsume = dto.quantity;
      const events = [];

      for (const lot of activeLots) {
        if (remainingToConsume <= 0) break;
        const lotQty = Number(lot.quantity);
        if (lotQty <= 0) continue;

        const deduct = Math.min(lotQty, remainingToConsume);
        const newQty = Number((lotQty - deduct).toFixed(3));

        await tx.inventoryLot.update({
          where: { id: lot.id },
          data: {
            quantity: newQty,
            status: newQty <= 0 ? LotStatus.CONSUMED : LotStatus.ACTIVE,
          },
        });

        const ev = await tx.consumptionEvent.create({
          data: {
            householdId,
            itemId: item.id,
            inventoryLotId: lot.id,
            userId,
            quantity: deduct,
            unit: lot.unit,
            reason,
          },
        });
        events.push(ev);
        remainingToConsume = Number((remainingToConsume - deduct).toFixed(3));
      }

      const remainingTotal = Number(
        (totalAvailable - dto.quantity).toFixed(3),
      );

      if (remainingTotal <= Number(item.minThreshold)) {
        const existingUnread = await tx.notification.findFirst({
          where: {
            householdId,
            relatedItemId: item.id,
            type: NotificationType.LOW_STOCK,
            isRead: false,
          },
        });

        if (!existingUnread) {
          await tx.notification.create({
            data: {
              householdId,
              type: NotificationType.LOW_STOCK,
              title: `Low stock: ${item.name}`,
              message: `${item.name} is down to ${remainingTotal} ${item.defaultUnit} (min threshold: ${Number(item.minThreshold)}).`,
              relatedItemId: item.id,
            },
          });
        }
      }

      return {
        itemId: item.id,
        itemName: item.name,
        consumedQuantity: dto.quantity,
        remainingQuantity: remainingTotal,
        isLowStock: remainingTotal <= Number(item.minThreshold),
        events,
      };
    });

    return consumptionResult;
  }

  async removeLot(householdId: string, lotId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const existing = await this.prisma.inventoryLot.findFirst({
      where: { id: lotId, householdId },
    });

    if (!existing) {
      throw new NotFoundException('Inventory lot not found');
    }

    await this.prisma.inventoryLot.delete({ where: { id: lotId } });
    return { deleted: true };
  }
}
