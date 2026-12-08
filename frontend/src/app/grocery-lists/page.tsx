'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Plus,
  ShoppingBag,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  formatCategory,
  formatCurrency,
  ITEM_CATEGORIES,
  UNIT_TYPES,
} from '@/components/StatusBadges';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type {
  GroceryEntry,
  GroceryList,
  ItemCategory,
  UnitType,
} from '@/types';

export default function GroceryListsPage() {
  const { activeHouseholdId, activeHousehold } = useAuth();
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create List
  const [newListTitle, setNewListTitle] = useState('');
  const [creatingList, setCreatingList] = useState(false);

  // Add Entry
  const [entryName, setEntryName] = useState('');
  const [entryCategory, setEntryCategory] = useState<ItemCategory>('PRODUCE');
  const [entryQty, setEntryQty] = useState('1');
  const [entryUnit, setEntryUnit] = useState<UnitType>('PCS');
  const [entryPrice, setEntryPrice] = useState('');

  // Sync to inventory on purchase toggle
  const [syncToPantry, setSyncToPantry] = useState(true);

  const loadLists = useCallback(async () => {
    if (!activeHouseholdId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getGroceryLists(activeHouseholdId);
      setLists(data);
      setSelectedListId((prev) =>
        prev && data.some((l) => l.id === prev) ? prev : (data[0]?.id ?? null),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load grocery lists',
      );
    } finally {
      setLoading(false);
    }
  }, [activeHouseholdId]);

  useEffect(() => {
    void loadLists();
  }, [loadLists]);

  const activeList = lists.find((l) => l.id === selectedListId) ?? null;

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId || !newListTitle.trim()) return;
    setCreatingList(true);
    setError(null);
    try {
      const created = await api.createGroceryList(activeHouseholdId, {
        title: newListTitle.trim(),
      });
      setNewListTitle('');
      setSelectedListId(created.id);
      setToast(`Created list "${created.title}"`);
      await loadLists();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create list');
    } finally {
      setCreatingList(false);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId || !activeList || !entryName.trim()) return;
    setError(null);
    try {
      await api.addGroceryEntry(activeHouseholdId, activeList.id, {
        name: entryName.trim(),
        category: entryCategory,
        quantity: Number(entryQty),
        unit: entryUnit,
        ...(entryPrice ? { estimatedPrice: Number(entryPrice) } : {}),
      });
      setEntryName('');
      setEntryQty('1');
      setEntryPrice('');
      await loadLists();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item');
    }
  };

  const handleTogglePurchased = async (entry: GroceryEntry) => {
    if (!activeHouseholdId || !activeList) return;
    setError(null);
    try {
      const nextPurchased = !entry.isPurchased;
      await api.updateGroceryEntry(
        activeHouseholdId,
        activeList.id,
        entry.id,
        {
          isPurchased: nextPurchased,
          addToInventory: nextPurchased && syncToPantry,
        },
      );
      if (nextPurchased && syncToPantry && !entry.addedToInventory) {
        setToast(`Purchased "${entry.name}" and added to Pantry Inventory`);
      }
      await loadLists();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update item');
    }
  };

  const handlePopulateSuggestions = async () => {
    if (!activeHouseholdId || !activeList) return;
    setError(null);
    try {
      const res = await api.populateSuggestions(
        activeHouseholdId,
        activeList.id,
      );
      setToast(
        res.addedCount > 0
          ? `Added ${res.addedCount} smart restock suggestion(s)`
          : 'All suggested items are already on this list',
      );
      await loadLists();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not populate suggestions',
      );
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!activeHouseholdId || !activeList) return;
    try {
      await api.deleteGroceryEntry(activeHouseholdId, activeList.id, entryId);
      await loadLists();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove entry');
    }
  };

  const handleDeleteList = async (listId: string) => {
    if (!activeHouseholdId) return;
    try {
      await api.deleteGroceryList(activeHouseholdId, listId);
      setToast('Grocery list deleted');
      await loadLists();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete list');
    }
  };

  return (
    <AppShell
      title="Grocery Lists"
      subtitle="Plan shopping trips, auto-add restock suggestions, and sync purchases back to inventory"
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Lists */}
        <div className="space-y-4 lg:col-span-4">
          <form
            onSubmit={handleCreateList}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <label
              htmlFor="new-list-title"
              className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              New Shopping List
            </label>
            <div className="flex gap-2">
              <input
                id="new-list-title"
                type="text"
                required
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                placeholder="e.g. Weekend Market Run"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={creatingList}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Create
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Your Lists ({lists.length})
            </p>
            {loading && lists.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">Loading lists...</p>
            ) : lists.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                No grocery lists yet. Create one above!
              </p>
            ) : (
              <div className="space-y-1.5">
                {lists.map((list) => {
                  const selected = list.id === selectedListId;
                  return (
                    <div
                      key={list.id}
                      onClick={() => setSelectedListId(list.id)}
                      className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                        selected
                          ? 'bg-emerald-50 ring-1 ring-emerald-500'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {list.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {list.purchasedCount}/{list.totalCount} purchased ·{' '}
                          {formatCurrency(
                            list.estimatedTotal,
                            activeHousehold?.currency ?? 'USD',
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="Delete list"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteList(list.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Active List Entries */}
        <div className="lg:col-span-8">
          {!activeList ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
              <ShoppingBag className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">
                Select or create a grocery list to manage items.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* List Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {activeList.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeList.purchasedCount} of {activeList.totalCount}{' '}
                    items checked · Estimated Total:{' '}
                    <span className="font-semibold text-slate-700">
                      {formatCurrency(
                        activeList.estimatedTotal,
                        activeHousehold?.currency ?? 'USD',
                      )}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={syncToPantry}
                      onChange={(e) => setSyncToPantry(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    Auto-add checked items to Pantry
                  </label>
                  <button
                    type="button"
                    onClick={() => void handlePopulateSuggestions()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    Add Smart Suggestions
                  </button>
                </div>
              </div>

              {/* Add Item Form */}
              <form
                onSubmit={handleAddEntry}
                className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-12"
              >
                <input
                  type="text"
                  required
                  value={entryName}
                  onChange={(e) => setEntryName(e.target.value)}
                  placeholder="Add item (e.g. Whole Milk)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-4"
                />
                <select
                  value={entryCategory}
                  onChange={(e) =>
                    setEntryCategory(e.target.value as ItemCategory)
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm sm:col-span-2"
                >
                  {ITEM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatCategory(c)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={entryQty}
                  onChange={(e) => setEntryQty(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm sm:col-span-2"
                />
                <select
                  value={entryUnit}
                  onChange={(e) => setEntryUnit(e.target.value as UnitType)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm sm:col-span-2"
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:col-span-2"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </form>

              {/* Entries List */}
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
                {activeList.entries.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    This grocery list is empty. Add items above or click{' '}
                    <span className="font-semibold">Add Smart Suggestions</span>.
                  </p>
                ) : (
                  activeList.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70"
                    >
                      <button
                        type="button"
                        onClick={() => void handleTogglePurchased(entry)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        {entry.isPurchased ? (
                          <CheckSquare className="h-5 w-5 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="h-5 w-5 shrink-0 text-slate-400" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-semibold ${
                                entry.isPurchased
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900'
                              }`}
                            >
                              {entry.name}
                            </span>
                            {entry.isAutoSuggested && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Smart Suggestion
                              </span>
                            )}
                            {entry.addedToInventory && (
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                                In Pantry
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {entry.quantity} {entry.unit} ·{' '}
                            {formatCategory(entry.category)}
                            {entry.estimatedPrice !== null
                              ? ` · Est. ${formatCurrency(entry.estimatedPrice * entry.quantity, activeHousehold?.currency ?? 'USD')}`
                              : ''}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteEntry(entry.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove ${entry.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
