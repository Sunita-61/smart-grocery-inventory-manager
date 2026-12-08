import { BadRequestException } from '@nestjs/common';
import { LotStatus, NotificationType, UnitType } from '@prisma/client';
import { computeExpiryStatus, InventoryService } from './inventory.service';

describe('computeExpiryStatus', () => {
  const baseDate = new Date('2026-12-08T12:00:00.000Z');

  it('returns NO_EXPIRY when expiresAt is null', () => {
    expect(computeExpiryStatus(null, 5, baseDate)).toEqual({
      expiryStatus: 'NO_EXPIRY',
      daysUntilExpiry: null,
    });
  });

  it('returns EXPIRED when expiresAt is in the past', () => {
    const yesterday = new Date('2026-12-07T10:00:00.000Z');
    const res = computeExpiryStatus(yesterday, 5, baseDate);
    expect(res.expiryStatus).toBe('EXPIRED');
    expect(res.daysUntilExpiry).toBeLessThan(0);
  });

  it('returns EXPIRING_SOON when within alertDays', () => {
    const inThreeDays = new Date('2026-12-11T10:00:00.000Z');
    const res = computeExpiryStatus(inThreeDays, 5, baseDate);
    expect(res.expiryStatus).toBe('EXPIRING_SOON');
    expect(res.daysUntilExpiry).toBe(3);
  });

  it('returns FRESH when beyond alertDays', () => {
    const inTenDays = new Date('2026-12-18T10:00:00.000Z');
    const res = computeExpiryStatus(inTenDays, 5, baseDate);
    expect(res.expiryStatus).toBe('FRESH');
    expect(res.daysUntilExpiry).toBe(10);
  });
});

describe('InventoryService.consume', () => {
  it('consumes FIFO across lots and triggers low-stock notification', async () => {
    const updatedLots: Array<{ id: string; quantity: number; status: LotStatus }> = [];
    const createdEvents: Array<{ quantity: number; inventoryLotId: string }> = [];
    const createdNotifications: Array<{ type: NotificationType; title: string }> = [];

    const mockTx = {
      inventoryLot: {
        update: jest.fn(async ({ where, data }) => {
          updatedLots.push({
            id: where.id,
            quantity: Number(data.quantity),
            status: data.status,
          });
        }),
      },
      consumptionEvent: {
        create: jest.fn(async ({ data }) => {
          createdEvents.push({
            quantity: Number(data.quantity),
            inventoryLotId: data.inventoryLotId,
          });
          return { id: `ev-${createdEvents.length}`, ...data };
        }),
      },
      notification: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async ({ data }) => {
          createdNotifications.push({ type: data.type, title: data.title });
          return data;
        }),
      },
    };

    const mockPrisma = {
      item: {
        findFirst: jest.fn(async () => ({
          id: 'item-1',
          householdId: 'hh-1',
          name: 'Whole Milk',
          defaultUnit: UnitType.L,
          minThreshold: 2,
        })),
      },
      inventoryLot: {
        findMany: jest.fn(async () => [
          { id: 'lot-1', quantity: 2, unit: UnitType.L },
          { id: 'lot-2', quantity: 3, unit: UnitType.L },
        ]),
      },
      $transaction: jest.fn(async (fn) => fn(mockTx)),
    };

    const mockAccess = {
      verifyMembership: jest.fn(async () => ({ role: 'OWNER' })),
    };

    const service = new InventoryService(
      mockPrisma as never,
      mockAccess as never,
    );

    const result = await service.consume('hh-1', 'user-1', {
      itemId: 'item-1',
      quantity: 3.5,
      reason: 'USED',
    });

    expect(mockAccess.verifyMembership).toHaveBeenCalledWith('hh-1', 'user-1');
    expect(updatedLots).toEqual([
      { id: 'lot-1', quantity: 0, status: LotStatus.CONSUMED },
      { id: 'lot-2', quantity: 1.5, status: LotStatus.ACTIVE },
    ]);
    expect(createdEvents).toEqual([
      { quantity: 2, inventoryLotId: 'lot-1' },
      { quantity: 1.5, inventoryLotId: 'lot-2' },
    ]);
    expect(result.remainingQuantity).toBe(1.5);
    expect(result.isLowStock).toBe(true);
    expect(createdNotifications).toHaveLength(1);
    expect(createdNotifications[0].type).toBe(NotificationType.LOW_STOCK);
  });

  it('throws BadRequestException when requested quantity exceeds stock', async () => {
    const mockPrisma = {
      item: {
        findFirst: jest.fn(async () => ({
          id: 'item-1',
          name: 'Eggs',
          defaultUnit: UnitType.PCS,
          minThreshold: 2,
        })),
      },
      inventoryLot: {
        findMany: jest.fn(async () => [
          { id: 'lot-1', quantity: 2, unit: UnitType.PCS },
        ]),
      },
    };
    const mockAccess = {
      verifyMembership: jest.fn(async () => ({ role: 'MEMBER' })),
    };

    const service = new InventoryService(
      mockPrisma as never,
      mockAccess as never,
    );

    await expect(
      service.consume('hh-1', 'user-1', { itemId: 'item-1', quantity: 5 }),
    ).rejects.toThrow(BadRequestException);
  });
});
