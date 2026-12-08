export type HouseholdType = 'HOUSEHOLD' | 'HOSTEL' | 'CAFE';
export type MemberRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type ItemCategory =
  | 'PRODUCE'
  | 'DAIRY'
  | 'GRAINS'
  | 'PROTEIN'
  | 'BEVERAGES'
  | 'SPICES'
  | 'SNACKS'
  | 'FROZEN'
  | 'CLEANING'
  | 'OTHER';

export type UnitType =
  | 'KG'
  | 'G'
  | 'L'
  | 'ML'
  | 'PCS'
  | 'PACK'
  | 'BOX'
  | 'BOTTLE'
  | 'DOZEN'
  | 'CUP';

export type LotStatus = 'ACTIVE' | 'CONSUMED' | 'EXPIRED' | 'DISCARDED';
export type ExpiryStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'FRESH' | 'NO_EXPIRY';
export type GroceryListStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type NotificationType =
  | 'LOW_STOCK'
  | 'EXPIRING_SOON'
  | 'EXPIRED'
  | 'RESTOCK_SUGGESTION'
  | 'SYSTEM';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface HouseholdMember {
  id: string;
  householdId: string;
  userId: string;
  role: MemberRole;
  joinedAt: string;
  user: User;
}

export interface Household {
  id: string;
  name: string;
  type: HouseholdType;
  inviteCode: string;
  currency: string;
  expiryAlertDays: number;
  myRole?: MemberRole;
  members?: HouseholdMember[];
  _count?: {
    members: number;
    items: number;
    inventoryLots: number;
    groceryLists: number;
    recipes?: number;
  };
}

export interface ItemSummary {
  id: string;
  householdId: string;
  name: string;
  category: ItemCategory;
  defaultUnit: UnitType;
  minThreshold: number;
  targetQuantity: number;
  defaultShelfLifeDays?: number | null;
  barcode?: string | null;
  notes?: string | null;
  totalQuantity: number;
  activeLotCount: number;
  isLowStock: boolean;
  earliestExpiry?: string | null;
  latestPrice?: number | null;
}

export interface InventoryLot {
  id: string;
  householdId: string;
  itemId: string;
  quantity: number;
  initialQuantity: number;
  unit: UnitType;
  unitPrice: number | null;
  storageLocation: string;
  purchasedAt: string;
  expiresAt: string | null;
  status: LotStatus;
  notes: string | null;
  expiryStatus: ExpiryStatus;
  daysUntilExpiry: number | null;
  item: {
    id: string;
    name: string;
    category: ItemCategory;
    defaultUnit: UnitType;
    minThreshold: number;
    targetQuantity: number;
  };
}

export interface GroceryEntry {
  id: string;
  groceryListId: string;
  itemId: string | null;
  name: string;
  category: ItemCategory;
  quantity: number;
  unit: UnitType;
  estimatedPrice: number | null;
  actualPrice: number | null;
  isPurchased: boolean;
  purchasedAt: string | null;
  addedToInventory: boolean;
  isAutoSuggested: boolean;
  notes: string | null;
}

export interface GroceryList {
  id: string;
  householdId: string;
  createdById: string | null;
  title: string;
  status: GroceryListStatus;
  notes: string | null;
  scheduledFor: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; name: string } | null;
  entries: GroceryEntry[];
  totalCount: number;
  purchasedCount: number;
  estimatedTotal: number;
}

export interface RestockSuggestion {
  itemId: string;
  name: string;
  category: ItemCategory;
  unit: UnitType;
  currentStock: number;
  minThreshold: number;
  targetQuantity: number;
  suggestedQuantity: number;
  dailyConsumptionRate: number;
  estimatedDaysRemaining: number | null;
  reason: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'HIGH_CONSUMPTION' | 'EXPIRING_REPLACEMENT';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedUnitPrice: number | null;
  estimatedTotalCost: number | null;
  alreadyOnActiveList: boolean;
}

export interface NotificationItem {
  id: string;
  householdId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedItemId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface Recipe {
  id: string;
  householdId: string;
  name: string;
  description: string | null;
  servings: number;
  prepMinutes: number | null;
  missingCount: number;
  readyToCook: boolean;
  ingredients: Array<{
    id: string;
    itemId: string | null;
    ingredientName: string;
    quantity: number;
    unit: UnitType;
    availableQuantity: number;
    inStock: boolean;
  }>;
}

export interface DashboardSummary {
  household: {
    id: string;
    name: string;
    type: HouseholdType;
    currency: string;
    expiryAlertDays: number;
  };
  stats: {
    totalCatalogItems: number;
    activeStockLots: number;
    lowStockCount: number;
    expiringSoonCount: number;
    expiredCount: number;
    activeGroceryLists: number;
    pendingGroceryItems: number;
    unreadNotificationsCount: number;
    estimatedInventoryValue: number;
  };
  lowStockItems: Array<{
    id: string;
    name: string;
    category: ItemCategory;
    defaultUnit: UnitType;
    currentQuantity: number;
    minThreshold: number;
    targetQuantity: number;
  }>;
  expiringLots: Array<{
    id: string;
    itemId: string;
    itemName: string;
    category: ItemCategory;
    quantity: number;
    unit: UnitType;
    storageLocation: string;
    expiresAt: string | null;
    expiryStatus: ExpiryStatus;
    daysUntilExpiry: number | null;
  }>;
  suggestions: RestockSuggestion[];
  unreadNotifications: NotificationItem[];
  recentConsumption: Array<{
    id: string;
    quantity: number;
    unit: UnitType;
    reason: string;
    consumedAt: string;
    item: { id: string; name: string; category: ItemCategory };
    user: { id: string; name: string } | null;
  }>;
  categoryBreakdown: Array<{ category: string; count: number }>;
}
