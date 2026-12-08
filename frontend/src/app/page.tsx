'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Coffee,
  Home,
  Package,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white">
      {/* Header */}
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">PantryFlow</span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-20 text-center">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" />
          Smart Grocery List & Inventory Manager
        </div>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
          Zero food waste.{' '}
          <span className="text-emerald-400">Effortless restocking.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-slate-300 sm:text-lg">
          Track pantry stock by batch and expiry date, catch low-stock items
          before they run out, and turn intelligent restocking suggestions into
          collaborative shopping lists.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href={user ? '/dashboard' : '/register'}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
          >
            {user ? 'Go to Dashboard' : 'Create Free Workspace'}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Sign In / Demo Account
          </Link>
        </div>

        {/* Workspace Use-Cases */}
        <div className="mt-14 grid gap-4 text-left sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <Home className="mb-3 h-6 w-6 text-emerald-400" />
            <h3 className="font-bold text-white">Households</h3>
            <p className="mt-1 text-sm text-slate-300">
              Share live pantry stock and weekend grocery lists across family
              members with instant updates.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <Building2 className="mb-3 h-6 w-6 text-sky-400" />
            <h3 className="font-bold text-white">Hostels & Co-Living</h3>
            <p className="mt-1 text-sm text-slate-300">
              Coordinate bulk staples, track consumption rates, and keep shared
              kitchens stocked.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <Coffee className="mb-3 h-6 w-6 text-amber-400" />
            <h3 className="font-bold text-white">Small Cafés</h3>
            <p className="mt-1 text-sm text-slate-300">
              Monitor milk, beans, and fresh produce batches using FIFO expiry
              alerts and supplier restock lists.
            </p>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="border-t border-white/10 bg-slate-900/50 py-16">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <Package className="mb-3 h-6 w-6 text-emerald-400" />
            <h4 className="font-semibold text-white">Batch & Lot Tracking</h4>
            <p className="mt-1 text-xs text-slate-400">
              Track storage locations, unit prices, and FIFO consumption events.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <Clock className="mb-3 h-6 w-6 text-amber-400" />
            <h4 className="font-semibold text-white">Expiry Alerts</h4>
            <p className="mt-1 text-xs text-slate-400">
              Color-coded indicators highlight expired and expiring-soon lots.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <AlertTriangle className="mb-3 h-6 w-6 text-rose-400" />
            <h4 className="font-semibold text-white">Smart Restocking</h4>
            <p className="mt-1 text-xs text-slate-400">
              Detects low stock and high consumption velocity automatically.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
            <ShoppingCart className="mb-3 h-6 w-6 text-sky-400" />
            <h4 className="font-semibold text-white">1-Click Pantry Sync</h4>
            <p className="mt-1 text-xs text-slate-400">
              Mark items purchased on a grocery list and restock inventory
              instantly.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          PantryFlow — Built with Next.js, NestJS, Prisma & PostgreSQL
        </span>
      </footer>
    </div>
  );
}
