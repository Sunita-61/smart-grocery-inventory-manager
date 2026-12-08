import { ItemCategory, UnitType } from '@prisma/client';
import { GroceryListsService } from './grocery-lists.service';

describe('GroceryListsService.getRestockSuggestions', () => {
  it('identifies out-of-stock and low-stock items with estimated cost', async () => {
    const mockPrisma = {
      household: {
        findUniqueOrThrow: jest.fn(async () => ({ expiryAlertDays: 5 })),
      },
      item: {
        findMany: jest.fn(async () => [
          {
            id: 'item-empty',
            name: 'Coffee Beans',
            category: ItemCategory.BEVERAGES,
            defaultUnit: UnitType.KG,
            minThreshold: 2,
            targetQuantity: 6,
            inventoryLots: [],
            priceHistories: [{ price: 15.5 }],
          },
          {
            id: 'item-healthy',
            name: 'Sugar',
            category: ItemCategory.GRAINS,
            defaultUnit: UnitType.KG,
            minThreshold: 2,
            targetQuantity: 5,
            inventoryLots: [{ quantity: 4, expiresAt: null }],
            priceHistories: [],
          },
        ]),
      },
      groceryEntry: {
        findMany: jest.fn(async () => []),
      },
      consumptionEvent: {
        groupBy: jest.fn(async () => []),
      },
    };

    const mockAccess = {
      verifyMembership: jest.fn(async () => ({ role: 'OWNER' })),
    };

    const service = new GroceryListsService(
      mockPrisma as never,
      mockAccess as never,
    );

    const suggestions = await service.getRestockSuggestions('hh-1', 'user-1');

    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toMatchObject({
      itemId: 'item-empty',
      name: 'Coffee Beans',
      reason: 'OUT_OF_STOCK',
      priority: 'HIGH',
      suggestedQuantity: 6,
      estimatedUnitPrice: 15.5,
      estimatedTotalCost: 93,
      alreadyOnActiveList: false,
    });
  });
});
