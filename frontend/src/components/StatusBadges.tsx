'use client';

import type { ExpiryStatus, ItemCategory, UnitType } from '@/types';

export const ITEM_CATEGORIES: ItemCategory[] = [
  'PRODUCE',
  'DAIRY',
  'GRAINS',
  'PROTEIN',
  'BEVERAGES',
  'SPICES',
  'SNACKS',
  'FROZEN',
  'CLEANING',
  'OTHER',
];

export const UNIT_TYPES: UnitType[] = [
  'PCS',
  'KG',
  'G',
  'L',
  'ML',
  'PACK',
  'BOX',
  'BOTTLE',
  'DOZEN',
  'CUP',
];

export function formatCategory(cat: string): string {
  return cat.charAt(0) + cat.slice(1).toLowerCase();
}

export function formatCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined) return '—';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function ExpiryBadge({
  status,
  daysUntilExpiry,
}: {
  status: ExpiryStatus;
  daysUntilExpiry: number | null;
}) {
  if (status === 'EXPIRED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        Expired {daysUntilExpiry !== null ? `(${Math.abs(daysUntilExpiry)}d ago)` : ''}
      </span>
    );
  }
  if (status === 'EXPIRING_SOON') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        {daysUntilExpiry === 0 ? 'Expires today' : `In ${daysUntilExpiry}d`}
      </span>
    );
  }
  if (status === 'FRESH') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        Fresh ({daysUntilExpiry}d)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
      No expiry
    </span>
  );
}

export function StockBadge({
  quantity,
  minThreshold,
}: {
  quantity: number;
  minThreshold: number;
}) {
  if (quantity <= 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
        Out of stock
      </span>
    );
  }
  if (quantity <= minThreshold) {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Low stock
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      Healthy
    </span>
  );
}
