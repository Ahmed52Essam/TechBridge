export type ProductCategory = 'pc_bundle' | 'laptop_workstation';

export type UseCase = 'cad' | 'programming' | 'graphic_design' | 'video_editing';

export type RequestStatus =
  | 'pending'
  | 'contacted'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export type RequestStatusMeta = {
  label: string;
  className: string;
};

export type Product = {
  id: number;
  slug: string;
  name: string;
  category: ProductCategory;
  use_cases: string[];
  cpu: string;
  gpu: string;
  ram_gb: number;
  storage_gb: number;
  monthly_price_egp: number;
  description: string;
};

export type CartItem = {
  productId: number;
  quantity: number;
};

export type QuoteRequestItemResponse = {
  product_id: number;
  product_slug: string;
  product_name: string;
  quantity: number;
  unit_price_egp: number;
  line_total_egp: number;
};

export type QuoteRequestResponse = {
  id: number;
  company_name: string | null;
  phone: string | null;
  notes: string | null;
  status: string;
  estimated_monthly_egp: number;
  created_at: string;
  items: QuoteRequestItemResponse[];
  message?: string | null;
};

export type AdminQuoteRequestResponse = QuoteRequestResponse & {
  user_id: number;
  user_name: string;
  user_email: string;
};

export type AiBuddyMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type AiBuddyRecommendation = {
  product_id: number;
  product_slug: string;
  product_name: string;
  quantity: number;
  unit_price_egp: number;
  line_total_egp: number;
  reason: string;
};

export type AiBuddyResponse = {
  reply: string;
  recommendations: AiBuddyRecommendation[];
  estimated_monthly_egp: number;
};

export const AI_BUDDY_MAX_HISTORY = 10;
export const AI_BUDDY_MAX_MESSAGE_LENGTH = 1000;
const AI_BUDDY_STORAGE_KEY = 'techbridge_ai_buddy_v1';

export type AiBuddyChatTurn = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: AiBuddyRecommendation[];
  estimatedMonthlyEgp?: number;
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  pc_bundle: 'PC Bundle',
  laptop_workstation: 'Laptop Workstation',
};

export const USE_CASE_LABELS: Record<UseCase, string> = {
  cad: 'CAD',
  programming: 'Programming',
  graphic_design: 'Graphic Design',
  video_editing: 'Video Editing',
};

export const REQUEST_STATUS_OPTIONS: RequestStatus[] = [
  'pending',
  'contacted',
  'confirmed',
  'completed',
  'cancelled',
];

export const REQUEST_STATUS_META: Record<RequestStatus, RequestStatusMeta> = {
  pending: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-800',
  },
  contacted: {
    label: 'Contacted',
    className: 'bg-sky-100 text-sky-800',
  },
  confirmed: {
    label: 'Confirmed',
    className: 'bg-emerald-100 text-emerald-800',
  },
  completed: {
    label: 'Completed',
    className: 'bg-indigo-100 text-indigo-800',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-rose-100 text-rose-800',
  },
};

export const MAX_ITEM_QUANTITY = 500;
const CART_STORAGE_KEY = 'techbridge_cart_v1';

export function formatEgp(amount: number): string {
  return `EGP ${amount.toLocaleString('en-US')}`;
}

export function formatStorage(storageGb: number): string {
  if (storageGb >= 1000 && storageGb % 1000 === 0) {
    return `${storageGb / 1000} TB NVMe`;
  }
  return `${storageGb} GB NVMe`;
}

export function getUseCaseLabel(tag: string): string {
  if (tag in USE_CASE_LABELS) {
    return USE_CASE_LABELS[tag as UseCase];
  }
  return tag.replace(/_/g, ' ');
}

export function getCategoryLabel(category: string): string {
  if (category in CATEGORY_LABELS) {
    return CATEGORY_LABELS[category as ProductCategory];
  }
  return category.replace(/_/g, ' ');
}

export function getRequestStatusMeta(status: string): RequestStatusMeta {
  const normalized = status.trim().toLowerCase();
  if (normalized in REQUEST_STATUS_META) {
    return REQUEST_STATUS_META[normalized as RequestStatus];
  }
  const formatted = normalized
    ? normalized.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
    : 'Unknown';
  return {
    label: formatted,
    className: 'bg-slate-100 text-slate-700',
  };
}

export function loadCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is CartItem =>
          typeof entry === 'object' &&
          entry !== null &&
          typeof (entry as CartItem).productId === 'number' &&
          Number.isInteger((entry as CartItem).productId) &&
          typeof (entry as CartItem).quantity === 'number' &&
          Number.isInteger((entry as CartItem).quantity) &&
          (entry as CartItem).quantity >= 1
      )
      .map((entry) => ({
        productId: entry.productId,
        quantity: Math.min(entry.quantity, MAX_ITEM_QUANTITY),
      }));
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function addToCart(items: CartItem[], productId: number, quantity = 1): CartItem[] {
  const safeQty = Math.max(1, Math.floor(quantity));
  const existing = items.find((item) => item.productId === productId);
  if (!existing) {
    return [...items, { productId, quantity: Math.min(safeQty, MAX_ITEM_QUANTITY) }];
  }
  return items.map((item) =>
    item.productId === productId
      ? { ...item, quantity: Math.min(item.quantity + safeQty, MAX_ITEM_QUANTITY) }
      : item
  );
}

export function updateCartQuantity(items: CartItem[], productId: number, quantity: number): CartItem[] {
  const safeQty = Math.floor(quantity);
  if (safeQty <= 0) {
    return items.filter((item) => item.productId !== productId);
  }
  return items.map((item) =>
    item.productId === productId
      ? { ...item, quantity: Math.min(safeQty, MAX_ITEM_QUANTITY) }
      : item
  );
}

export function removeFromCart(items: CartItem[], productId: number): CartItem[] {
  return items.filter((item) => item.productId !== productId);
}

export function getCartCount(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function getSafeNextPath(rawNext: string | null, fallback = '/'): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return fallback;
  }
  return rawNext;
}

export function buildAiBuddyHistory(turns: AiBuddyMessage[]): AiBuddyMessage[] {
  return turns
    .map((turn) => ({
      role: turn.role,
      content: turn.content.trim().slice(0, AI_BUDDY_MAX_MESSAGE_LENGTH),
    }))
    .filter((turn) => turn.content.length > 0)
    .slice(-AI_BUDDY_MAX_HISTORY);
}

export function loadAiBuddyTurns(): AiBuddyChatTurn[] {
  try {
    const raw = window.sessionStorage.getItem(AI_BUDDY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is AiBuddyChatTurn =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as AiBuddyChatTurn).id === 'number' &&
        ((entry as AiBuddyChatTurn).role === 'user' ||
          (entry as AiBuddyChatTurn).role === 'assistant') &&
        typeof (entry as AiBuddyChatTurn).content === 'string'
    );
  } catch {
    return [];
  }
}

export function saveAiBuddyTurns(turns: AiBuddyChatTurn[]): void {
  try {
    if (turns.length === 0) {
      window.sessionStorage.removeItem(AI_BUDDY_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(AI_BUDDY_STORAGE_KEY, JSON.stringify(turns));
    }
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}
