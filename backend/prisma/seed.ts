import {
  GroceryListStatus,
  HouseholdType,
  ItemCategory,
  LotStatus,
  MemberRole,
  UnitType,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const demoEmail = 'demo@pantryflow.app';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log('Seed data already present for demo@pantryflow.app');
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 10);

  const user = await prisma.user.create({
    data: {
      email: demoEmail,
      name: 'Alex Rivera',
      passwordHash,
    },
  });

  const household = await prisma.household.create({
    data: {
      name: 'Sunrise Café & Pantry',
      type: HouseholdType.CAFE,
      inviteCode: 'SUNRISE1',
      currency: 'USD',
      expiryAlertDays: 5,
      members: {
        create: {
          userId: user.id,
          role: MemberRole.OWNER,
        },
      },
    },
  });

  const now = new Date();
  const daysFromNow = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const milk = await prisma.item.create({
    data: {
      householdId: household.id,
      name: 'Whole Milk',
      category: ItemCategory.DAIRY,
      defaultUnit: UnitType.L,
      minThreshold: 4,
      targetQuantity: 12,
      defaultShelfLifeDays: 7,
    },
  });

  const espresso = await prisma.item.create({
    data: {
      householdId: household.id,
      name: 'Espresso Beans',
      category: ItemCategory.BEVERAGES,
      defaultUnit: UnitType.KG,
      minThreshold: 3,
      targetQuantity: 10,
      defaultShelfLifeDays: 90,
    },
  });

  const strawberries = await prisma.item.create({
    data: {
      householdId: household.id,
      name: 'Fresh Strawberries',
      category: ItemCategory.PRODUCE,
      defaultUnit: UnitType.BOX,
      minThreshold: 2,
      targetQuantity: 6,
      defaultShelfLifeDays: 4,
    },
  });

  const oatMilk = await prisma.item.create({
    data: {
      householdId: household.id,
      name: 'Barista Oat Milk',
      category: ItemCategory.DAIRY,
      defaultUnit: UnitType.L,
      minThreshold: 5,
      targetQuantity: 15,
      defaultShelfLifeDays: 30,
    },
  });

  await prisma.inventoryLot.createMany({
    data: [
      {
        householdId: household.id,
        itemId: milk.id,
        quantity: 2.5,
        initialQuantity: 6,
        unit: UnitType.L,
        unitPrice: 1.95,
        storageLocation: 'Walk-in Fridge',
        expiresAt: daysFromNow(2),
        status: LotStatus.ACTIVE,
      },
      {
        householdId: household.id,
        itemId: espresso.id,
        quantity: 6.5,
        initialQuantity: 10,
        unit: UnitType.KG,
        unitPrice: 18.5,
        storageLocation: 'Dry Pantry',
        expiresAt: daysFromNow(45),
        status: LotStatus.ACTIVE,
      },
      {
        householdId: household.id,
        itemId: strawberries.id,
        quantity: 1,
        initialQuantity: 4,
        unit: UnitType.BOX,
        unitPrice: 4.5,
        storageLocation: 'Chiller',
        expiresAt: daysFromNow(-1),
        status: LotStatus.ACTIVE,
      },
      {
        householdId: household.id,
        itemId: oatMilk.id,
        quantity: 3,
        initialQuantity: 12,
        unit: UnitType.L,
        unitPrice: 2.8,
        storageLocation: 'Walk-in Fridge',
        expiresAt: daysFromNow(18),
        status: LotStatus.ACTIVE,
      },
    ],
  });

  await prisma.priceHistory.createMany({
    data: [
      { householdId: household.id, itemId: milk.id, price: 1.95, quantity: 1, unit: UnitType.L, storeName: 'Metro Wholesale' },
      { householdId: household.id, itemId: espresso.id, price: 18.5, quantity: 1, unit: UnitType.KG, storeName: 'Roasters Co.' },
      { householdId: household.id, itemId: strawberries.id, price: 4.5, quantity: 1, unit: UnitType.BOX, storeName: 'Fresh Market' },
      { householdId: household.id, itemId: oatMilk.id, price: 2.8, quantity: 1, unit: UnitType.L, storeName: 'Metro Wholesale' },
    ],
  });

  await prisma.consumptionEvent.createMany({
    data: [
      { householdId: household.id, itemId: milk.id, userId: user.id, quantity: 3.5, unit: UnitType.L, reason: 'USED' },
      { householdId: household.id, itemId: oatMilk.id, userId: user.id, quantity: 9, unit: UnitType.L, reason: 'USED' },
      { householdId: household.id, itemId: espresso.id, userId: user.id, quantity: 3.5, unit: UnitType.KG, reason: 'USED' },
    ],
  });

  await prisma.groceryList.create({
    data: {
      householdId: household.id,
      createdById: user.id,
      title: 'Weekly Café Restock',
      status: GroceryListStatus.ACTIVE,
      notes: 'Morning delivery run before 8 AM',
      entries: {
        create: [
          {
            itemId: milk.id,
            name: 'Whole Milk',
            category: ItemCategory.DAIRY,
            quantity: 10,
            unit: UnitType.L,
            estimatedPrice: 1.95,
            isAutoSuggested: true,
          },
          {
            name: 'Sourdough Loaves',
            category: ItemCategory.GRAINS,
            quantity: 6,
            unit: UnitType.PCS,
            estimatedPrice: 4.25,
          },
        ],
      },
    },
  });

  await prisma.recipe.create({
    data: {
      householdId: household.id,
      name: 'Iced Strawberry Latte',
      description: 'Signature café summer drink',
      servings: 4,
      prepMinutes: 8,
      ingredients: {
        create: [
          { itemId: espresso.id, ingredientName: 'Espresso Beans', quantity: 0.25, unit: UnitType.KG },
          { itemId: milk.id, ingredientName: 'Whole Milk', quantity: 1, unit: UnitType.L },
          { itemId: strawberries.id, ingredientName: 'Fresh Strawberries', quantity: 2, unit: UnitType.BOX },
        ],
      },
    },
  });

  console.log('Seeded Sunrise Café & Pantry successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
