import { Injectable, NotFoundException } from '@nestjs/common';
import { ItemCategory, LotStatus, UnitType } from '@prisma/client';
import { HouseholdAccessService } from '../common/household-access.module';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRecipeDto } from './dto/recipe.dto';

@Injectable()
export class RecipesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: HouseholdAccessService,
  ) {}

  async findAll(householdId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const [recipes, activeLots] = await Promise.all([
      this.prisma.recipe.findMany({
        where: { householdId },
        include: { ingredients: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.inventoryLot.findMany({
        where: { householdId, status: LotStatus.ACTIVE },
        include: { item: { select: { id: true, name: true } } },
      }),
    ]);

    const stockByItemId = new Map<string, number>();
    const stockByName = new Map<string, number>();
    for (const lot of activeLots) {
      stockByItemId.set(
        lot.itemId,
        (stockByItemId.get(lot.itemId) ?? 0) + Number(lot.quantity),
      );
      const lower = lot.item.name.toLowerCase();
      stockByName.set(lower, (stockByName.get(lower) ?? 0) + Number(lot.quantity));
    }

    return recipes.map((r) => {
      const ingredients = r.ingredients.map((ing) => {
        const available = ing.itemId
          ? (stockByItemId.get(ing.itemId) ?? 0)
          : (stockByName.get(ing.ingredientName.toLowerCase()) ?? 0);
        const required = Number(ing.quantity);
        return {
          ...ing,
          quantity: required,
          availableQuantity: available,
          inStock: available >= required,
        };
      });

      const missingCount = ingredients.filter((i) => !i.inStock).length;
      return {
        ...r,
        ingredients,
        missingCount,
        readyToCook: missingCount === 0,
      };
    });
  }

  async create(householdId: string, userId: string, dto: CreateRecipeDto) {
    await this.access.verifyMembership(householdId, userId);

    const items = await this.prisma.item.findMany({
      where: { householdId },
      select: { id: true, name: true },
    });
    const itemByName = new Map(items.map((i) => [i.name.toLowerCase(), i.id]));

    const recipe = await this.prisma.recipe.create({
      data: {
        householdId,
        name: dto.name.trim(),
        description: dto.description?.trim(),
        servings: dto.servings ?? 2,
        prepMinutes: dto.prepMinutes,
        ingredients: {
          create: dto.ingredients.map((ing) => ({
            itemId:
              ing.itemId ?? itemByName.get(ing.ingredientName.trim().toLowerCase()) ?? null,
            ingredientName: ing.ingredientName.trim(),
            quantity: ing.quantity,
            unit: ing.unit ?? UnitType.PCS,
          })),
        },
      },
      include: { ingredients: true },
    });

    return {
      ...recipe,
      ingredients: recipe.ingredients.map((i) => ({
        ...i,
        quantity: Number(i.quantity),
      })),
    };
  }

  async addMissingToGroceryList(
    householdId: string,
    recipeId: string,
    listId: string,
    userId: string,
  ) {
    await this.access.verifyMembership(householdId, userId);

    const [recipe, list] = await Promise.all([
      this.prisma.recipe.findFirst({
        where: { id: recipeId, householdId },
        include: { ingredients: true },
      }),
      this.prisma.groceryList.findFirst({
        where: { id: listId, householdId },
      }),
    ]);

    if (!recipe) throw new NotFoundException('Recipe not found');
    if (!list) throw new NotFoundException('Grocery list not found');

    const activeLots = await this.prisma.inventoryLot.findMany({
      where: { householdId, status: LotStatus.ACTIVE },
      include: { item: { select: { id: true, name: true, category: true } } },
    });

    const stockByItemId = new Map<string, number>();
    const stockByName = new Map<string, number>();
    for (const lot of activeLots) {
      stockByItemId.set(
        lot.itemId,
        (stockByItemId.get(lot.itemId) ?? 0) + Number(lot.quantity),
      );
      stockByName.set(
        lot.item.name.toLowerCase(),
        (stockByName.get(lot.item.name.toLowerCase()) ?? 0) + Number(lot.quantity),
      );
    }

    const missing = recipe.ingredients.filter((ing) => {
      const available = ing.itemId
        ? (stockByItemId.get(ing.itemId) ?? 0)
        : (stockByName.get(ing.ingredientName.toLowerCase()) ?? 0);
      return available < Number(ing.quantity);
    });

    if (missing.length === 0) {
      return { addedCount: 0, entries: [] };
    }

    const created = await this.prisma.$transaction(
      missing.map((ing) =>
        this.prisma.groceryEntry.create({
          data: {
            groceryListId: listId,
            itemId: ing.itemId,
            name: ing.ingredientName,
            category: ItemCategory.OTHER,
            quantity: Number(ing.quantity),
            unit: ing.unit,
            notes: `For recipe: ${recipe.name}`,
          },
        }),
      ),
    );

    return {
      addedCount: created.length,
      entries: created.map((e) => ({ ...e, quantity: Number(e.quantity) })),
    };
  }

  async remove(householdId: string, recipeId: string, userId: string) {
    await this.access.verifyMembership(householdId, userId);

    const recipe = await this.prisma.recipe.findFirst({
      where: { id: recipeId, householdId },
    });
    if (!recipe) throw new NotFoundException('Recipe not found');

    await this.prisma.recipe.delete({ where: { id: recipeId } });
    return { deleted: true };
  }
}
