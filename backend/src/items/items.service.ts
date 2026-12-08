import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ItemCategory, LotStatus, Prisma } from '@prisma/client';
import { HouseholdAccessService } from '../common/household-access.module';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto, UpdateItemDto } from './dto/item.dto';

@Injectable()
export class ItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
  ) {}

  async findAll(
    householdId: string,
    userId: string,
    filters?: { search?: string; category?: ItemCategory },
  ) {
    await this.access.verifyMembership(householdId, userId);

    const where: Prisma.ItemWhereInput = {
      householdId,
      ...(filters?.category ? { category: filters.category } : {}),
      ...(filters?.search
        ? { name: { contains: filters.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const items = await this.prisma.item.findMany({
      where,
      include: {
        inventoryLots: {
          where: { status: LotStatus.ACTIVE },
          orderBy: { expiresAt: 'asc' },
        },
        priceHistories: {
          orderBy: { recordedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
    });

    return items.map((item) => {
      const totalQuantity = item.inventoryLots.reduce(
        (sum, lot) => sum + Number(lot.quantity),
        0,
      );
      const minThreshold = Number(item.minThreshold);
      const targetQuantity = Number(item.targetQuantity);

      return {
        id: item.id,
        householdId: item.householdId,
        name: item.name,
        category: item.category,
        defaultUnit: item.defaultUnit,
        minThreshold,
        targetQuantity,
        defaultShelfLifeDays: item.defaultShelfLifeDays,
        barcode: item.barcode,
        notes: item.notes,
        totalQuantity,
        activeLotCount: item.inventoryLots.length,
        isLowStock: totalQuantity <= minThreshold,
        earliestExpiry:
          item.inventoryLots.find((l) => l.expiresAt !== null)?.expiresAt ??
          null,
        latestPrice: item.priceHistories[0]
          ? Number(item.priceHistories[0].price)
          : null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      };
    });
  }

  async create(householdId: string, userId: string, dto: CreateItemDto) {
    await this.access.verifyMembership(householdId, userId);

    const trimmedName = dto.name.trim();
    const existing = await this.prisma.item.findFirst({
      where: {
        householdId,
        name: { equals: trimmedName, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Item "${trimmedName}" already exists in this household`,
      );
    }

    const item = await this.prisma.item.create({
      data: {
        householdId,
        name: trimmedName,
        category: dto.category ?? ItemCategory.OTHER,
        defaultUnit: dto.defaultUnit,
        minThreshold: dto.minThreshold ?? 1,
        targetQuantity: dto.targetQuantity ?? 2,
        defaultShelfLifeDays: dto.defaultShelfLifeDays,
        barcode: dto.barcode?.trim(),
        notes: dto.notes?.trim(),
      },
    });

    return {
      ...item,
      minThreshold: Number(item.minThreshold),
      targetQuantity: Number(item.targetQuantity),
    };
  }

  async update(
    householdId: string,
    itemId: string,
    userId: string,
    dto: UpdateItemDto,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const item = await this.prisma.item.findFirst({
      where: { id: itemId, householdId },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    const updated = await this.prisma.item.update({
      where: { id: itemId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.defaultUnit !== undefined
          ? { defaultUnit: dto.defaultUnit }
          : {}),
        ...(dto.minThreshold !== undefined
          ? { minThreshold: dto.minThreshold }
          : {}),
        ...(dto.targetQuantity !== undefined
          ? { targetQuantity: dto.targetQuantity }
          : {}),
        ...(dto.defaultShelfLifeDays !== undefined
          ? { defaultShelfLifeDays: dto.defaultShelfLifeDays }
          : {}),
        ...(dto.barcode !== undefined ? { barcode: dto.barcode } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
    });

    return {
      ...updated,
      minThreshold: Number(updated.minThreshold),
      targetQuantity: Number(updated.targetQuantity),
    };
  }

  async remove(householdId: string, itemId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const item = await this.prisma.item.findFirst({
      where: { id: itemId, householdId },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    await this.prisma.item.delete({ where: { id: itemId } });
    return { deleted: true };
  }

  async getHistory(householdId: string, itemId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const item = await this.prisma.item.findFirst({
      where: { id: itemId, householdId },
    });
    if (!item) {
      throw new NotFoundException('Item not found');
    }

    const [priceHistory, consumptionEvents] = await Promise.all([
      this.prisma.priceHistory.findMany({
        where: { householdId, itemId },
        orderBy: { recordedAt: 'desc' },
        take: 20,
      }),
      this.prisma.consumptionEvent.findMany({
        where: { householdId, itemId },
        include: {
          user: { select: { id: true, name: true } },
        },
        orderBy: { consumedAt: 'desc' },
        take: 20,
      }),
    ]);

    return {
      item: {
        ...item,
        minThreshold: Number(item.minThreshold),
        targetQuantity: Number(item.targetQuantity),
      },
      priceHistory: priceHistory.map((p) => ({
        ...p,
        price: Number(p.price),
        quantity: Number(p.quantity),
      })),
      consumptionEvents: consumptionEvents.map((e) => ({
        ...e,
        quantity: Number(e.quantity),
      })),
    };
  }
}
