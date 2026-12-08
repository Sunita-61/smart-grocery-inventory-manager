'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  Package,
  Plus,
  RefreshCw,
  ShoppingCart,
  TrendingDown,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import {
  ExpiryBadge,
  formatCategory,
  formatCurrency,
  StockBadge,
} from '@/components/StatusBadges';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { DashboardSummary, GroceryList, RestockSuggestion } from '@/types';

export default function DashboardPage() {
  const { activeHouseholdId, activeHousehold } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!activeHouseholdId) return;
    setLoading(true);
    setError(null);
    try {
      const [summary, groceryLists] = await Promise.all([
        api.getDashboard(activeHouseholdId),
        api.getGroceryLists(activeHouseholdId),
      ]);
      setData(summary);
      setLists(groceryLists.filter((l) => l.status === 'ACTIVE'));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load dashboard',
      );
    } finally {
      setLoading(false);
    }
  }, [activeHouseholdId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleQuickRestock = async (suggestion: RestockSuggestion) => {
    if (!activeHouseholdId) return;
    setAddingId(suggestion.itemId);
    try {
      let targetListId = lists[0]?.id;
      if (!targetListId) {
        const created = await api.createGroceryList(activeHouseholdId, {
          title: 'Smart Restock List',
        });
        targetListId = created.id;
      }
      await api.populateSuggestions(activeHouseholdId, targetListId, [
        suggestion.itemId,
      ]);
      setToast(`Added ${suggestion.name} to grocery list`);
      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not add suggestion',
      );
    } finally {
      setAddingId(null);
    }
  };

  return (
    <AppShell
      title="Dashboard"
      subtitle={
        activeHousehold
          ? `${activeHousehold.name} · ${activeHousehold.type} Overview`
          : 'Pantry & grocery intelligence'
      }
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Stock
          </Link>
        </div>
      }
    >
      {toast && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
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
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Active Stock Lots
                </p>
                <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                  <Package className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {data.stats.activeStockLots}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {data.stats.totalCatalogItems} catalog items
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Low-Stock Items
                </p>
                <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
                  <TrendingDown className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {data.stats.lowStockCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Below minimum threshold
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Expiry Alerts
                </p>
                <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {data.stats.expiringSoonCount + data.stats.expiredCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {data.stats.expiredCount} expired ·{' '}
                {data.stats.expiringSoonCount} expiring soon
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Grocery & Stock Value
                </p>
                <div className="rounded-lg bg-sky-50 p-2 text-sky-600">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {formatCurrency(
                  data.stats.estimatedInventoryValue,
                  data.household.currency,
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {data.stats.pendingGroceryItems} items on{' '}
                {data.stats.activeGroceryLists} active list(s)
              </p>
            </div>
          </div>

          {/* Alerts + Restocking Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Smart Restocking Suggestions */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Smart Restocking Suggestions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Based on thresholds, expiry & 14-day consumption
                  </p>
                </div>
                <Link
                  href="/alerts"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {data.suggestions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  All stocked up! No restocking suggestions right now.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.suggestions.map((s) => (
                    <div
                      key={s.itemId}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {s.name}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              s.priority === 'HIGH'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {s.reason.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Stock: {s.currentStock} {s.unit} · Suggest buying{' '}
                          <span className="font-semibold text-slate-700">
                            +{s.suggestedQuantity} {s.unit}
                          </span>
                          {s.estimatedTotalCost !== null
                            ? ` (~${formatCurrency(s.estimatedTotalCost, data.household.currency)})`
                            : ''}
                        </p>
                      </div>
                      {s.alreadyOnActiveList ? (
                        <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600">
                          On List
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={addingId === s.itemId}
                          onClick={() => void handleQuickRestock(s)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                          {addingId === s.itemId ? 'Adding...' : 'Add'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Expiry Watchlist */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Expiry Watchlist
                  </h2>
                  <p className="text-xs text-slate-500">
                    Items expiring within {data.household.expiryAlertDays} days
                  </p>
                </div>
                <Link
                  href="/inventory"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                >
                  Open Pantry <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {data.expiringLots.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  No expired or soon-to-expire batches.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.expiringLots.map((lot) => (
                    <div
                      key={lot.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {lot.itemName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {lot.quantity} {lot.unit} · {lot.storageLocation}
                        </p>
                      </div>
                      <ExpiryBadge
                        status={lot.expiryStatus}
                        daysUntilExpiry={lot.daysUntilExpiry}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Low Stock & Recent Consumption */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Low Stock Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Low-Stock Alerts
                </h2>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              {data.lowStockItems.length === 0 ? (
                <p className="text-sm text-slate-500">
                  All items are above their minimum thresholds.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="pb-2 font-semibold">Item</th>
                        <th className="pb-2 font-semibold">Current</th>
                        <th className="pb-2 font-semibold">Min</th>
                        <th className="pb-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.lowStockItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 font-medium text-slate-900">
                            {item.name}
                            <span className="ml-2 text-xs text-slate-400">
                              {formatCategory(item.category)}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-700">
                            {item.currentQuantity} {item.defaultUnit}
                          </td>
                          <td className="py-2.5 text-slate-500">
                            {item.minThreshold} {item.defaultUnit}
                          </td>
                          <td className="py-2.5">
                            <StockBadge
                              quantity={item.currentQuantity}
                              minThreshold={item.minThreshold}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Consumption */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Recent Consumption Activity
              </h2>
              {data.recentConsumption.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No consumption events recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentConsumption.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {ev.item.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {ev.reason} · {ev.user?.name ?? 'Member'} ·{' '}
                          {new Date(ev.consumedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="font-semibold text-slate-700">
                        -{ev.quantity} {ev.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
