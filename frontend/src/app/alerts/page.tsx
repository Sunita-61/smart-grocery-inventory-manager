'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  RefreshCw,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { formatCategory, formatCurrency } from '@/components/StatusBadges';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type {
  GroceryList,
  NotificationItem,
  RestockSuggestion,
} from '@/types';

export default function AlertsPage() {
  const { activeHouseholdId, activeHousehold } = useAuth();
  const [suggestions, setSuggestions] = useState<RestockSuggestion[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!activeHouseholdId) return;
    setLoading(true);
    setError(null);
    try {
      await api.syncNotifications(activeHouseholdId);
      const [sugg, notifs, gLists] = await Promise.all([
        api.getSuggestions(activeHouseholdId),
        api.getNotifications(activeHouseholdId),
        api.getGroceryLists(activeHouseholdId),
      ]);
      setSuggestions(sugg);
      setNotifications(notifs);
      const active = gLists.filter((l) => l.status === 'ACTIVE');
      setLists(active);
      setSelectedListId((prev) =>
        prev && active.some((l) => l.id === prev)
          ? prev
          : (active[0]?.id ?? ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, [activeHouseholdId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddAllToList = async () => {
    if (!activeHouseholdId) return;
    setError(null);
    try {
      let targetId = selectedListId;
      if (!targetId) {
        const created = await api.createGroceryList(activeHouseholdId, {
          title: 'Restock Shopping List',
        });
        targetId = created.id;
      }
      const res = await api.populateSuggestions(activeHouseholdId, targetId);
      setToast(`Added ${res.addedCount} item(s) to your grocery list`);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not populate grocery list',
      );
    }
  };

  const handleAddSingle = async (itemId: string, name: string) => {
    if (!activeHouseholdId) return;
    try {
      let targetId = selectedListId;
      if (!targetId) {
        const created = await api.createGroceryList(activeHouseholdId, {
          title: 'Restock Shopping List',
        });
        targetId = created.id;
      }
      await api.populateSuggestions(activeHouseholdId, targetId, [itemId]);
      setToast(`Added ${name} to grocery list`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item');
    }
  };

  const handleMarkAllRead = async () => {
    if (!activeHouseholdId) return;
    await api.markAllNotificationsRead(activeHouseholdId);
    await loadAll();
  };

  const handleMarkOneRead = async (id: string) => {
    if (!activeHouseholdId) return;
    await api.markNotificationRead(activeHouseholdId, id);
    await loadAll();
  };

  return (
    <AppShell
      title="Alerts & Restocking"
      subtitle="Intelligent low-stock detection, expiry warnings, and automated restock planning"
      actions={
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          Scan Inventory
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Suggestions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Restocking Suggestions ({suggestions.length})
              </h2>
              <p className="text-xs text-slate-500">
                Prioritized by stock deficit, expiry risk & 14-day consumption
              </p>
            </div>
            {suggestions.length > 0 && (
              <div className="flex items-center gap-2">
                {lists.length > 0 && (
                  <select
                    value={selectedListId}
                    onChange={(e) => setSelectedListId(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => void handleAddAllToList()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Add All to List
                </button>
              </div>
            )}
          </div>

          {suggestions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No restocking needed! All items meet their target thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {suggestions.map((s) => (
                <div
                  key={s.itemId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {s.name}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {formatCategory(s.category)}
                      </span>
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
                    <p className="mt-1 text-xs text-slate-500">
                      Current: {s.currentStock} {s.unit} (Min: {s.minThreshold}) ·
                      Suggested: +{s.suggestedQuantity} {s.unit}
                      {s.estimatedDaysRemaining !== null
                        ? ` · ~${s.estimatedDaysRemaining}d supply left`
                        : ''}
                      {s.estimatedTotalCost !== null
                        ? ` · Est. ${formatCurrency(s.estimatedTotalCost, activeHousehold?.currency ?? 'USD')}`
                        : ''}
                    </p>
                  </div>
                  {s.alreadyOnActiveList ? (
                    <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                      Already on list
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleAddSingle(s.itemId, s.name)}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      + Add to List
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Notifications Feed */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Bell className="h-4 w-4 text-amber-500" />
              Notifications
            </h2>
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No notifications yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 transition ${
                    n.isRead
                      ? 'border-slate-100 bg-slate-50 text-slate-500'
                      : 'border-amber-200 bg-amber-50/50 text-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold">{n.title}</p>
                      <p className="mt-0.5 text-xs">{n.message}</p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void handleMarkOneRead(n.id)}
                        className="shrink-0 text-[11px] font-semibold text-emerald-700 hover:underline"
                      >
                        Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
