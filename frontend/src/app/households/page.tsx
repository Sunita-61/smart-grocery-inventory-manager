'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { Household, HouseholdType, MemberRole } from '@/types';

export default function HouseholdsPage() {
  const {
    user,
    households,
    activeHouseholdId,
    setActiveHouseholdId,
    refreshAuth,
  } = useAuth();
  const [details, setDetails] = useState<Household | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create household
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<HouseholdType>('HOUSEHOLD');
  const [newCurrency, setNewCurrency] = useState('USD');

  // Join household
  const [inviteCode, setInviteCode] = useState('');

  // Add member
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<MemberRole>('MEMBER');

  // Edit settings
  const [alertDays, setAlertDays] = useState('5');

  const loadDetails = useCallback(async () => {
    if (!activeHouseholdId) {
      setDetails(null);
      return;
    }
    try {
      const h = await api.getHousehold(activeHouseholdId);
      setDetails(h);
      setAlertDays(String(h.expiryAlertDays));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load household details',
      );
    }
  }, [activeHouseholdId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.createHousehold({
        name: newName,
        type: newType,
        currency: newCurrency,
      });
      setNewName('');
      await refreshAuth();
      setActiveHouseholdId(created.id);
      setToast(`Created workspace "${created.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create');
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const joined = await api.joinHousehold(inviteCode);
      setInviteCode('');
      await refreshAuth();
      setActiveHouseholdId(joined.id);
      setToast(`Joined "${joined.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId) return;
    setError(null);
    try {
      await api.addMember(activeHouseholdId, memberEmail, memberRole);
      setMemberEmail('');
      setToast('Member added to workspace');
      await loadDetails();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    }
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHouseholdId) return;
    setError(null);
    try {
      await api.updateHousehold(activeHouseholdId, {
        expiryAlertDays: Number(alertDays),
      });
      setToast('Household alert settings updated');
      await refreshAuth();
      await loadDetails();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!activeHouseholdId) return;
    setError(null);
    try {
      await api.removeMember(activeHouseholdId, memberId);
      setToast('Member removed');
      await refreshAuth();
      await loadDetails();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  const copyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      setToast(`Copied invite code: ${code}`);
    }
  };

  return (
    <AppShell
      title="Households & Workspaces"
      subtitle="Manage shared households, hostels, cafés, invite codes, and member roles"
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
        {/* Create & Join */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Plus className="h-4 w-4 text-emerald-600" />
              Create New Workspace
            </h2>
            <div className="space-y-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Workspace name (e.g. Oak Hostel Kitchen)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as HouseholdType)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="HOUSEHOLD">Household</option>
                  <option value="HOSTEL">Hostel</option>
                  <option value="CAFE">Small Café</option>
                </select>
                <input
                  type="text"
                  maxLength={5}
                  value={newCurrency}
                  onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
                  placeholder="USD"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Create Workspace
              </button>
            </div>
          </form>

          <form
            onSubmit={handleJoin}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <KeyRound className="h-4 w-4 text-sky-600" />
              Join via Invite Code
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Enter invite code (e.g. SUNRISE1)"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Join
              </button>
            </div>
          </form>

          {/* Your Workspaces List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Your Workspaces ({households.length})
            </h2>
            <div className="space-y-2">
              {households.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setActiveHouseholdId(h.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                    h.id === activeHouseholdId
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {h.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {h.type} · Role: {h.myRole}
                    </p>
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                    {h.inviteCode}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Workspace Details & Members */}
        <div className="lg:col-span-7">
          {details ? (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {details.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {details.type} · Currency: {details.currency} · Your
                      Role: {details.myRole}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyCode(details.inviteCode)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Code: {details.inviteCode}
                  </button>
                </div>

                {(details.myRole === 'OWNER' || details.myRole === 'ADMIN') && (
                  <form
                    onSubmit={handleUpdateSettings}
                    className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4"
                  >
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Expiry Warning Window (days)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="60"
                        value={alertDays}
                        onChange={(e) => setAlertDays(e.target.value)}
                        className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Save Settings
                    </button>
                  </form>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
                  <Users className="h-4 w-4 text-emerald-600" />
                  Members ({details.members?.length ?? 0})
                </h3>

                {(details.myRole === 'OWNER' || details.myRole === 'ADMIN') && (
                  <form
                    onSubmit={handleAddMember}
                    className="mb-4 flex flex-wrap gap-2"
                  >
                    <input
                      type="email"
                      required
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                      placeholder="Registered user's email"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <select
                      value={memberRole}
                      onChange={(e) =>
                        setMemberRole(e.target.value as MemberRole)
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    >
                      <option value="MEMBER">Member</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </form>
                )}

                <div className="divide-y divide-slate-100">
                  {details.members?.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {m.user.name}{' '}
                          {m.user.id === user?.id && (
                            <span className="text-xs font-normal text-slate-400">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{m.user.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {m.role}
                        </span>
                        {(details.myRole === 'OWNER' ||
                          details.myRole === 'ADMIN' ||
                          m.user.id === user?.id) && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveMember(m.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove member"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
              Create or join a workspace on the left to view its members and
              settings.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
