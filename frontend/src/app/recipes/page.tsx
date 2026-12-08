'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { UNIT_TYPES } from '@/components/StatusBadges';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { GroceryList, Recipe, UnitType } from '@/types';

export default function RecipesPage() {
  const { activeHouseholdId } = useAuth();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [servings, setServings] = useState('4');
  const [ingName, setIngName] = useState('');
  const [ingQty, setIngQty] = useState('1');
  const [ingUnit, setIngUnit] = useState<UnitType>('PCS');
  const [ingredients, setIngredients] = useState<
    Array<{ ingredientName: string; quantity: number; unit: UnitType }>
  >([]);

  const loadData = useCallback(async () => {
    if (!activeHouseholdId) return;
    setLoading(true);
    setError(null);
    try {
      const [rec, gLists] = await Promise.all([
        api.getRecipes(activeHouseholdId),
        api.getGroceryLists(activeHouseholdId),
      ]);
      setRecipes(rec);
      setLists(gLists.filter((l) => l.status === 'ACTIVE'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load recipes');
    } finally {
      setLoading(false);
    }
  }, [activeHouseholdId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const addIngredientRow = () => {
    if (!ingName.trim()) return;
    setIngredients((prev) => [
      ...prev,
      {
        ingredientName: ingName.trim(),
        quantity: Number(ingQty || 1),
        unit: ingUnit,
      },
    ]);
    setIngName('');
    setIngQty('1');
  };

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId) return;
    const finalIngredients =
      ingredients.length > 0
        ? ingredients
        : ingName.trim()
          ? [
              {
                ingredientName: ingName.trim(),
                quantity: Number(ingQty || 1),
                unit: ingUnit,
              },
            ]
          : [];
    if (finalIngredients.length === 0) {
      setError('Please add at least one ingredient');
      return;
    }

    setError(null);
    try {
      await api.createRecipe(activeHouseholdId, {
        name: name.trim(),
        description: description.trim() || undefined,
        servings: Number(servings || 2),
        ingredients: finalIngredients,
      });
      setShowCreate(false);
      setName('');
      setDescription('');
      setIngredients([]);
      setIngName('');
      setToast('Recipe saved');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create recipe');
    }
  };

  const handleAddMissing = async (recipeId: string, recipeName: string) => {
    if (!activeHouseholdId) return;
    try {
      let targetListId = lists[0]?.id;
      if (!targetListId) {
        const created = await api.createGroceryList(activeHouseholdId, {
          title: 'Recipe Ingredients List',
        });
        targetListId = created.id;
      }
      const res = await api.addRecipeMissingToList(
        activeHouseholdId,
        recipeId,
        targetListId,
      );
      setToast(
        `Added ${res.addedCount} missing ingredient(s) for ${recipeName} to grocery list`,
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not add missing items',
      );
    }
  };

  return (
    <AppShell
      title="Recipes & Meal Prep"
      subtitle="Check ingredient availability against your pantry and send missing items to your shopping list"
      actions={
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          New Recipe
        </button>
      }
    >
      {toast && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && recipes.length === 0 ? (
        <p className="text-sm text-slate-500">Loading recipes...</p>
      ) : recipes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <ChefHat className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">
            No recipes yet. Create one to check pantry readiness automatically!
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {recipes.map((recipe) => (
            <div
              key={recipe.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {recipe.name}
                    </h3>
                    {recipe.description && (
                      <p className="text-xs text-slate-500">
                        {recipe.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        recipe.readyToCook
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {recipe.readyToCook
                        ? 'Ready to cook'
                        : `${recipe.missingCount} missing`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        activeHouseholdId &&
                        void api
                          .deleteRecipe(activeHouseholdId, recipe.id)
                          .then(loadData)
                      }
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  {recipe.ingredients.map((ing) => (
                    <div
                      key={ing.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {ing.ingredientName} ({ing.quantity} {ing.unit})
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          ing.inStock ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {ing.inStock && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {ing.inStock
                          ? `In stock (${ing.availableQuantity})`
                          : `Need ${ing.quantity} (have ${ing.availableQuantity})`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {!recipe.readyToCook && (
                <button
                  type="button"
                  onClick={() => void handleAddMissing(recipe.id, recipe.name)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Add Missing Ingredients to Grocery List
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Create Recipe
            </h2>
            <form onSubmit={handleCreateRecipe} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Recipe Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Overnight Oats"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Servings
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional short note"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  Ingredients
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ingName}
                    onChange={(e) => setIngName(e.target.value)}
                    placeholder="Ingredient name"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={ingQty}
                    onChange={(e) => setIngQty(e.target.value)}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  />
                  <select
                    value={ingUnit}
                    onChange={(e) => setIngUnit(e.target.value as UnitType)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    {UNIT_TYPES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addIngredientRow}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Add
                  </button>
                </div>

                {ingredients.length > 0 && (
                  <ul className="mt-2.5 space-y-1">
                    {ingredients.map((i, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between rounded bg-white px-2.5 py-1 text-xs"
                      >
                        <span>
                          {i.ingredientName} — {i.quantity} {i.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setIngredients((prev) =>
                              prev.filter((_, p) => p !== idx),
                            )
                          }
                          className="text-rose-600"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Save Recipe
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
