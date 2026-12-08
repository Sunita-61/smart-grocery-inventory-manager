import type {
  DashboardSummary,
  ExpiryStatus,
  GroceryEntry,
  GroceryList,
  GroceryListStatus,
  Household,
  HouseholdType,
  InventoryLot,
  ItemCategory,
  ItemSummary,
  LotStatus,
  MemberRole,
  NotificationItem,
  Recipe,
  RestockSuggestion,
  UnitType,
  User,
} from '@/types';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

const TOKEN_KEY = 'sgim_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (Array.isArray(body?.message)) {
        message = body.message.join(', ');
      } else if (typeof body?.message === 'string') {
        message = body.message;
      }
    } catch {
      // keep default status message
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  register: (payload: {
    name: string;
    email: string;
    password: string;
    householdName?: string;
    householdType?: HouseholdType;
  }) =>
    request<{
      accessToken: string;
      user: User;
      defaultHousehold: Household | null;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Profile
  getMe: () => request<User & { memberships: Array<{ household: Household; role: MemberRole }> }>('/users/me'),
  updateMe: (payload: { name?: string; avatarUrl?: string }) =>
    request<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Households
  getHouseholds: () => request<Household[]>('/households'),
  getHousehold: (householdId: string) =>
    request<Household>(`/households/${householdId}`),
  createHousehold: (payload: {
    name: string;
    type?: HouseholdType;
    currency?: string;
    expiryAlertDays?: number;
  }) =>
    request<Household>('/households', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateHousehold: (
    householdId: string,
    payload: {
      name?: string;
      type?: HouseholdType;
      currency?: string;
      expiryAlertDays?: number;
    },
  ) =>
    request<Household>(`/households/${householdId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  joinHousehold: (inviteCode: string) =>
    request<Household>('/households/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    }),
  addMember: (householdId: string, email: string, role?: MemberRole) =>
    request(`/households/${householdId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  updateMemberRole: (householdId: string, memberId: string, role: MemberRole) =>
    request(`/households/${householdId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (householdId: string, memberId: string) =>
    request(`/households/${householdId}/members/${memberId}`, {
      method: 'DELETE',
    }),

  // Dashboard
  getDashboard: (householdId: string) =>
    request<DashboardSummary>(`/households/${householdId}/dashboard`),

  // Items
  getItems: (
    householdId: string,
    params?: { search?: string; category?: ItemCategory },
  ) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<ItemSummary[]>(`/households/${householdId}/items${suffix}`);
  },
  createItem: (
    householdId: string,
    payload: {
      name: string;
      category?: ItemCategory;
      defaultUnit?: UnitType;
      minThreshold?: number;
      targetQuantity?: number;
      defaultShelfLifeDays?: number;
      notes?: string;
    },
  ) =>
    request<ItemSummary>(`/households/${householdId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateItem: (
    householdId: string,
    itemId: string,
    payload: {
      name?: string;
      category?: ItemCategory;
      defaultUnit?: UnitType;
      minThreshold?: number;
      targetQuantity?: number;
      defaultShelfLifeDays?: number;
      notes?: string;
    },
  ) =>
    request(`/households/${householdId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteItem: (householdId: string, itemId: string) =>
    request(`/households/${householdId}/items/${itemId}`, {
      method: 'DELETE',
    }),

  // Inventory
  getInventory: (
    householdId: string,
    params?: {
      status?: LotStatus;
      category?: ItemCategory;
      search?: string;
      expiryStatus?: ExpiryStatus;
      storageLocation?: string;
    },
  ) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    if (params?.expiryStatus) qs.set('expiryStatus', params.expiryStatus);
    if (params?.storageLocation) qs.set('storageLocation', params.storageLocation);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ expiryAlertDays: number; lots: InventoryLot[] }>(
      `/households/${householdId}/inventory${suffix}`,
    );
  },
  addLot: (
    householdId: string,
    payload: {
      itemId?: string;
      itemName?: string;
      category?: ItemCategory;
      quantity: number;
      unit?: UnitType;
      unitPrice?: number;
      storageLocation?: string;
      expiresAt?: string;
      minThreshold?: number;
      targetQuantity?: number;
      storeName?: string;
      notes?: string;
    },
  ) =>
    request<InventoryLot>(`/households/${householdId}/inventory/lots`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLot: (
    householdId: string,
    lotId: string,
    payload: {
      quantity?: number;
      unit?: UnitType;
      unitPrice?: number;
      storageLocation?: string;
      expiresAt?: string | null;
      status?: LotStatus;
      notes?: string;
    },
  ) =>
    request<InventoryLot>(`/households/${householdId}/inventory/lots/${lotId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteLot: (householdId: string, lotId: string) =>
    request(`/households/${householdId}/inventory/lots/${lotId}`, {
      method: 'DELETE',
    }),
  consumeInventory: (
    householdId: string,
    payload: { itemId: string; lotId?: string; quantity: number; reason?: string },
  ) =>
    request(`/households/${householdId}/inventory/consume`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Grocery Lists & Suggestions
  getGroceryLists: (householdId: string) =>
    request<GroceryList[]>(`/households/${householdId}/grocery-lists`),
  createGroceryList: (
    householdId: string,
    payload: { title: string; notes?: string; scheduledFor?: string },
  ) =>
    request<GroceryList>(`/households/${householdId}/grocery-lists`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGroceryList: (
    householdId: string,
    listId: string,
    payload: { title?: string; status?: GroceryListStatus; notes?: string },
  ) =>
    request<GroceryList>(`/households/${householdId}/grocery-lists/${listId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteGroceryList: (householdId: string, listId: string) =>
    request(`/households/${householdId}/grocery-lists/${listId}`, {
      method: 'DELETE',
    }),
  addGroceryEntry: (
    householdId: string,
    listId: string,
    payload: {
      itemId?: string;
      name: string;
      category?: ItemCategory;
      quantity: number;
      unit?: UnitType;
      estimatedPrice?: number;
      notes?: string;
    },
  ) =>
    request<GroceryEntry>(
      `/households/${householdId}/grocery-lists/${listId}/entries`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  updateGroceryEntry: (
    householdId: string,
    listId: string,
    entryId: string,
    payload: {
      name?: string;
      quantity?: number;
      unit?: UnitType;
      estimatedPrice?: number;
      actualPrice?: number;
      isPurchased?: boolean;
      addToInventory?: boolean;
      storageLocation?: string;
      expiresAt?: string;
      notes?: string;
    },
  ) =>
    request<GroceryEntry>(
      `/households/${householdId}/grocery-lists/${listId}/entries/${entryId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),
  deleteGroceryEntry: (householdId: string, listId: string, entryId: string) =>
    request(
      `/households/${householdId}/grocery-lists/${listId}/entries/${entryId}`,
      { method: 'DELETE' },
    ),
  getSuggestions: (householdId: string) =>
    request<RestockSuggestion[]>(`/households/${householdId}/suggestions`),
  populateSuggestions: (
    householdId: string,
    listId: string,
    itemIds?: string[],
  ) =>
    request<{ addedCount: number; entries: GroceryEntry[] }>(
      `/households/${householdId}/grocery-lists/${listId}/populate-suggestions`,
      {
        method: 'POST',
        body: JSON.stringify({ itemIds }),
      },
    ),

  // Notifications
  getNotifications: (householdId: string, unreadOnly = false) =>
    request<NotificationItem[]>(
      `/households/${householdId}/notifications?unreadOnly=${unreadOnly}`,
    ),
  syncNotifications: (householdId: string) =>
    request<{ createdCount: number }>(
      `/households/${householdId}/notifications/sync`,
      { method: 'POST' },
    ),
  markNotificationRead: (householdId: string, notificationId: string) =>
    request(
      `/households/${householdId}/notifications/${notificationId}/read`,
      { method: 'PATCH' },
    ),
  markAllNotificationsRead: (householdId: string) =>
    request(`/households/${householdId}/notifications/read-all`, {
      method: 'PATCH',
    }),

  // Recipes
  getRecipes: (householdId: string) =>
    request<Recipe[]>(`/households/${householdId}/recipes`),
  createRecipe: (
    householdId: string,
    payload: {
      name: string;
      description?: string;
      servings?: number;
      prepMinutes?: number;
      ingredients: Array<{
        itemId?: string;
        ingredientName: string;
        quantity: number;
        unit?: UnitType;
      }>;
    },
  ) =>
    request<Recipe>(`/households/${householdId}/recipes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addRecipeMissingToList: (
    householdId: string,
    recipeId: string,
    listId: string,
  ) =>
    request<{ addedCount: number }>(
      `/households/${householdId}/recipes/${recipeId}/add-missing/${listId}`,
      { method: 'POST' },
    ),
  deleteRecipe: (householdId: string, recipeId: string) =>
    request(`/households/${householdId}/recipes/${recipeId}`, {
      method: 'DELETE',
    }),
};
