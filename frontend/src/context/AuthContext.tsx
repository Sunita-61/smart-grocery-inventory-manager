'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { api, getStoredToken, setStoredToken } from '@/lib/api';
import type { Household, HouseholdType, User } from '@/types';

const ACTIVE_HOUSEHOLD_KEY = 'sgim_active_household';

interface AuthContextValue {
  user: User | null;
  households: Household[];
  activeHousehold: Household | null;
  activeHouseholdId: string | null;
  loading: boolean;
  setActiveHouseholdId: (id: string) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    householdName?: string;
    householdType?: HouseholdType;
  }) => Promise<void>;
  logout: () => void;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [activeHouseholdId, setActiveHouseholdIdState] = useState<
    string | null
  >(null);
  const [loading, setLoading] = useState(true);

  const setActiveHouseholdId = useCallback((id: string) => {
    setActiveHouseholdIdState(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, id);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setHouseholds([]);
      setActiveHouseholdIdState(null);
      setLoading(false);
      return;
    }

    try {
      const [me, list] = await Promise.all([api.getMe(), api.getHouseholds()]);
      setUser({
        id: me.id,
        email: me.email,
        name: me.name,
        avatarUrl: me.avatarUrl,
      });
      setHouseholds(list);

      const savedId =
        typeof window !== 'undefined'
          ? localStorage.getItem(ACTIVE_HOUSEHOLD_KEY)
          : null;
      const validSaved = list.find((h) => h.id === savedId);
      const nextId = validSaved?.id ?? list[0]?.id ?? null;
      setActiveHouseholdIdState(nextId);
      if (nextId && typeof window !== 'undefined') {
        localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, nextId);
      }
    } catch {
      setStoredToken(null);
      setUser(null);
      setHouseholds([]);
      setActiveHouseholdIdState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      setStoredToken(res.accessToken);
      await refreshAuth();
    },
    [refreshAuth],
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      householdName?: string;
      householdType?: HouseholdType;
    }) => {
      const res = await api.register(payload);
      setStoredToken(res.accessToken);
      if (res.defaultHousehold && typeof window !== 'undefined') {
        localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, res.defaultHousehold.id);
      }
      await refreshAuth();
    },
    [refreshAuth],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(ACTIVE_HOUSEHOLD_KEY);
    }
    setUser(null);
    setHouseholds([]);
    setActiveHouseholdIdState(null);
  }, []);

  const activeHousehold =
    households.find((h) => h.id === activeHouseholdId) ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        households,
        activeHousehold,
        activeHouseholdId,
        loading,
        setActiveHouseholdId,
        login,
        register,
        logout,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
