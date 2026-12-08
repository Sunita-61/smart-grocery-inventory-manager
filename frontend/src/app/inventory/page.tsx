'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit2,
  MinusCircle,
  PackagePlus,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  ExpiryBadge,
  formatCategory,
  formatCurrency,
  ITEM_CATEGORIES,
  StockBadge,
  UNIT_TYPES,
} from '@/components/StatusBadges';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type {
  ExpiryStatus,
  InventoryLot,
  ItemCategory,
  ItemSummary,
  LotStatus,
  UnitType,
} from '@/types';

export default function InventoryPage() {
  const { activeHouseholdId, activeHousehold } = useAuth();
  const [tab, setTab] = useState<'lots' | 'catalog'>('lots');
  const [lots, setLots] = useState<InventoryLot[]>([]);
  const [items, setItems] = useState<ItemSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | ''>('');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryStatus | ''>('');
  const [statusFilter, setStatusFilter] = useState<LotStatus>('ACTIVE');

  // Add Lot Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [itemName, setItemName] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [category, setCategory] = useState<ItemCategory>('PRODUCE');
  const [quantity, setQuantity] = useState('2');
  const [unit, setUnit] = useState<UnitType>('PCS');
  const [unitPrice, setUnitPrice] = useState('');
  const [storageLocation, setStorageLocation] = useState('Pantry');
  const [expiresAt, setExpiresAt] = useState('');
  const [minThreshold, setMinThreshold] = useState('1');
  const [targetQuantity, setTargetQuantity] = useState('4');

  // Edit Lot Modal
  const [editingLot, setEditingLot] = useState<InventoryLot | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editExpiry, setEditExpiry] = useState('');
  const [editStatus, setEditStatus] = useState<LotStatus>('ACTIVE');

  // Consume Modal
  const [consumeTarget, setConsumeTarget] = useState<{
    itemId: string;
    lotId?: string;
    name: string;
    unit: UnitType;
    available: number;
  } | null>(null);
  const [consumeQty, setConsumeQty] = useState('1');
  const [consumeReason, setConsumeReason] = useState('USED');

  const loadData = useCallback(async () => {
    if (!activeHouseholdId) return;
    setLoading(true);
    setError(null);
    try {
      const [invRes, itemsRes] = await Promise.all([
        api.getInventory(activeHouseholdId, {
          status: statusFilter,
          ...(categoryFilter ? { category: categoryFilter } : {}),
          ...(expiryFilter ? { expiryStatus: expiryFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        }),
        api.getItems(activeHouseholdId, {
          ...(categoryFilter ? { category: categoryFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        }),
      ]);
      setLots(invRes.lots);
      setItems(itemsRes);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load inventory',
      );
    } finally {
      setLoading(false);
    }
  }, [
    activeHouseholdId,
    statusFilter,
    categoryFilter,
    expiryFilter,
    search,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId) return;
    setError(null);
    try {
      await api.addLot(activeHouseholdId, {
        ...(selectedItemId ? { itemId: selectedItemId } : { itemName }),
        category,
        quantity: Number(quantity),
        unit,
        ...(unitPrice ? { unitPrice: Number(unitPrice) } : {}),
        storageLocation,
        ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
        minThreshold: Number(minThreshold || 1),
        targetQuantity: Number(targetQuantity || 2),
      });
      setShowAddModal(false);
      setItemName('');
      setSelectedItemId('');
      setQuantity('2');
      setUnitPrice('');
      setExpiresAt('');
      setToast('Inventory lot added successfully');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item');
    }
  };

  const openEditLot = (lot: InventoryLot) => {
    setEditingLot(lot);
    setEditQty(String(lot.quantity));
    setEditLocation(lot.storageLocation);
    setEditExpiry(lot.expiresAt ? lot.expiresAt.slice(0, 10) : '');
    setEditStatus(lot.status);
  };

  const handleEditLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId || !editingLot) return;
    setError(null);
    try {
      await api.updateLot(activeHouseholdId, editingLot.id, {
        quantity: Number(editQty),
        storageLocation: editLocation,
        expiresAt: editExpiry ? new Date(editExpiry).toISOString() : null,
        status: editStatus,
      });
      setEditingLot(null);
      setToast('Inventory batch updated');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update batch');
    }
  };

  const handleConsume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId || !consumeTarget) return;
    setError(null);
    try {
      await api.consumeInventory(activeHouseholdId, {
        itemId: consumeTarget.itemId,
        ...(consumeTarget.lotId ? { lotId: consumeTarget.lotId } : {}),
        quantity: Number(consumeQty),
        reason: consumeReason,
      });
      setConsumeTarget(null);
      setConsumeQty('1');
      setToast(`Logged consumption for ${consumeTarget.name}`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to consume stock');
    }
  };

  const handleDeleteLot = async (lotId: string) => {
    if (!activeHouseholdId) return;
    try {
      await api.deleteLot(activeHouseholdId, lotId);
      setToast('Batch removed');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <AppShell
      title="Pantry & Inventory"
      subtitle="Track batches, storage locations, expiry dates, and stock thresholds"
      actions={
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <PackagePlus className="h-4 w-4" />
          Add Inventory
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

      {/* Tabs + Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('lots')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'lots'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock Batches ({lots.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'catalog'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Item Summary ({items.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ItemCategory | '')
            }
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {formatCategory(c)}
              </option>
            ))}
          </select>

          {tab === 'lots' && (
            <>
              <select
                value={expiryFilter}
                onChange={(e) =>
                  setExpiryFilter(e.target.value as ExpiryStatus | '')
                }
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="">All Expiry States</option>
                <option value="EXPIRED">Expired</option>
                <option value="EXPIRING_SOON">Expiring Soon</option>
                <option value="FRESH">Fresh</option>
                <option value="NO_EXPIRY">No Expiry</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as LotStatus)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="ACTIVE">Active Stock</option>
                <option value="CONSUMED">Consumed</option>
                <option value="EXPIRED">Marked Expired</option>
                <option value="DISCARDED">Discarded</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* Tables */}
      {tab === 'lots' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading && lots.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading inventory batches...
            </div>
          ) : lots.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-600">
                No matching inventory batches found.
              </p>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                + Add your first item
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Item</th>
                    <th className="px-4 py-3 font-semibold">Quantity</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Expiry</th>
                    <th className="px-4 py-3 font-semibold">Unit Price</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lots.map((lot) => (
                    <tr key={lot.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {lot.item.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatCategory(lot.item.category)}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {lot.quantity} {lot.unit}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {lot.storageLocation}
                      </td>
                      <td className="px-4 py-3">
                        <ExpiryBadge
                          status={lot.expiryStatus}
                          daysUntilExpiry={lot.daysUntilExpiry}
                        />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatCurrency(
                          lot.unitPrice,
                          activeHousehold?.currency ?? 'USD',
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {lot.status === 'ACTIVE' && lot.quantity > 0 && (
                            <button
                              type="button"
                              title="Use / Consume"
                              onClick={() =>
                                setConsumeTarget({
                                  itemId: lot.itemId,
                                  lotId: lot.id,
                                  name: lot.item.name,
                                  unit: lot.unit,
                                  available: lot.quantity,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <MinusCircle className="h-3.5 w-3.5" />
                              Use
                            </button>
                          )}
                          <button
                            type="button"
                            title="Edit lot"
                            onClick={() => openEditLot(lot)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete lot"
                            onClick={() => void handleDeleteLot(lot.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Total Stock</th>
                  <th className="px-4 py-3 font-semibold">Min / Target</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Quick Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatCategory(item.category)} · {item.activeLotCount}{' '}
                        lot(s)
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {item.totalQuantity} {item.defaultUnit}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.minThreshold} / {item.targetQuantity}{' '}
                      {item.defaultUnit}
                    </td>
                    <td className="px-4 py-3">
                      <StockBadge
                        quantity={item.totalQuantity}
                        minThreshold={item.minThreshold}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.totalQuantity > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setConsumeTarget({
                              itemId: item.id,
                              name: item.name,
                              unit: item.defaultUnit,
                              available: item.totalQuantity,
                            })
                          }
                          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          Consume FIFO
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Inventory Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Add Inventory Stock
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Add a new pantry item or restock an existing catalog item
            </p>
            <form onSubmit={handleAddLot} className="space-y-3.5">
              {items.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Existing Catalog Item (optional)
                  </label>
                  <select
                    value={selectedItemId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedItemId(val);
                      const found = items.find((i) => i.id === val);
                      if (found) {
                        setItemName(found.name);
                        setCategory(found.category);
                        setUnit(found.defaultUnit);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">-- Create / Type New Item --</option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.totalQuantity} {i.defaultUnit})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!selectedItemId && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Item Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. Greek Yogurt"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as ItemCategory)
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {ITEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {formatCategory(c)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as UnitType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {UNIT_TYPES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Unit Price
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    value={storageLocation}
                    onChange={(e) => setStorageLocation(e.target.value)}
                    placeholder="Fridge, Pantry, Freezer"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {!selectedItemId && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Low-Stock Threshold
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={minThreshold}
                      onChange={(e) => setMinThreshold(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Target Stock Level
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={targetQuantity}
                      onChange={(e) => setTargetQuantity(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Save Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Lot Modal */}
      {editingLot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Edit {editingLot.item.name}
            </h2>
            <form onSubmit={handleEditLot} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quantity ({editingLot.unit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Storage Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={editExpiry}
                  onChange={(e) => setEditExpiry(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Batch Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as LotStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="CONSUMED">Consumed</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="DISCARDED">Discarded</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLot(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Update Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Consume Modal */}
      {consumeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Use {consumeTarget.name}
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Available: {consumeTarget.available} {consumeTarget.unit}
            </p>
            <form onSubmit={handleConsume} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quantity Used ({consumeTarget.unit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={consumeTarget.available}
                  required
                  value={consumeQty}
                  onChange={(e) => setConsumeQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reason
                </label>
                <select
                  value={consumeReason}
                  onChange={(e) => setConsumeReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="USED">Cooked / Served</option>
                  <option value="SPOILED">Spoiled / Expired</option>
                  <option value="SHARED">Shared</option>
                  <option value="ADJUSTMENT">Stock Adjustment</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConsumeTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Confirm Consumption
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
