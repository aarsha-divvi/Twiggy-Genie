'use client';

import type { OrderPreviewPayload, ToolTraceEvent } from '@twiggy/shared';

export const API_URL = process.env.NEXT_PUBLIC_API_URL?.trim() || '';
export const MCP_URL =
  process.env.NEXT_PUBLIC_MCP_URL?.trim() ||
  (typeof window !== 'undefined' ? `${window.location.origin}/mcp` : 'http://localhost:4000/mcp');

export interface UserProfileData {
  id: string;
  email: string;
  name: string;
  diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg';
  allergens: string[];
  city: string;
  budget: number;
  spicePreference: number;
  defaultAddress?: {
    id: string;
    label: string;
    line1: string;
    city: string;
    lat: number;
    lng: number;
  };
}

export interface CartData {
  cart_id: string;
  cart_version: number;
  empty: boolean;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    rating: number;
    is_open: boolean;
  } | null;
  items: Array<{
    dish_id: string;
    name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    veg_type: string;
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[] | null;
    prep_minutes: number;
  }>;
  pricing: {
    subtotal: number;
    delivery_fee: number;
    taxes: number;
    total: number;
    currency: 'INR';
  };
  eta: {
    prep_minutes: number;
    travel_minutes: number;
    distance_km: number;
    total_eta_minutes: number;
  } | null;
  validation: {
    diet_ok: boolean;
    allergens_ok: boolean;
    budget_ok: boolean;
    restaurant_open: boolean;
    user_budget: number;
    requires_high_value_approval: boolean;
    issues: string[];
  };
}

export interface OrderRecord {
  order_id: string;
  order_number: string;
  status: string;
  restaurant: { id: string; name: string; city: string; cuisine: string };
  items: Array<{ dish_id: string; name: string; quantity: number; unit_price: number; line_total: number }>;
  pricing: { subtotal: number; delivery_fee: number; taxes: number; total: number; currency: 'INR' };
  eta_minutes: number;
  cancellable: boolean;
  status_history: Array<{ status: string; note: string | null; timestamp: string }>;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string;
  preview: string;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolTraces?: ToolTraceEvent[];
  orderPreview?: OrderPreviewPayload | null;
  placedOrder?: Record<string, unknown> | null;
  createdAt?: string;
}

function getHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function apiJson<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...getHeaders(token),
      ...(init?.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.message || body.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  getMeta: () =>
    apiJson<{
      total_restaurants: number;
      open_restaurants: number;
      total_dishes: number;
      cities: string[];
      cuisines: string[];
    }>('/api/restaurants/meta', null),

  login: (email: string, password: string) =>
    apiJson<{ user: UserProfileData; token: string }>('/api/auth/login', null, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    diet: string;
    allergens: string[];
    city: string;
    budget: number;
  }) =>
    apiJson<{ user: UserProfileData; token: string }>('/api/auth/register', null, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token: string) => apiJson<{ user: UserProfileData }>('/api/auth/me', token),

  updateProfile: (
    token: string,
    payload: {
      name?: string;
      diet?: string;
      allergens?: string[];
      city?: string;
      budget?: number;
      spicePreference?: number;
      defaultAddressLine1?: string;
    },
  ) =>
    apiJson<{ user: UserProfileData }>('/api/auth/profile', token, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCart: (token: string) => apiJson<CartData>('/api/cart', token),

  updateCartQty: (token: string, dishId: string, quantity: number) =>
    apiJson<{ cart: CartData }>(`/api/cart/items/${dishId}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),

  removeCartItem: (token: string, dishId: string) =>
    apiJson<{ cart: CartData }>(`/api/cart/items/${dishId}`, token, { method: 'DELETE' }),

  clearCart: (token: string) => apiJson<{ cart: CartData }>('/api/cart', token, { method: 'DELETE' }),

  previewOrder: (token: string) =>
    apiJson<OrderPreviewPayload>('/api/cart/preview', token, { method: 'POST', body: JSON.stringify({}) }),

  placeOrder: (token: string, confirmationId: string, highValueApproved = false) =>
    apiJson<OrderRecord>('/api/orders', token, {
      method: 'POST',
      body: JSON.stringify({ confirmation_id: confirmationId, high_value_approved: highValueApproved }),
    }),

  listOrders: (token: string) => apiJson<{ orders: OrderRecord[] }>('/api/orders', token),

  cancelOrder: (token: string, orderId: string, reason?: string) =>
    apiJson<{ cancelled: boolean; message: string }>(`/api/orders/${orderId}/cancel`, token, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  advanceOrdersSimulator: (token: string) =>
    apiJson<{ advanced: number }>('/api/orders/simulator/advance', token, { method: 'POST' }),

  listConversations: (token: string) =>
    apiJson<{ conversations: ConversationSummary[] }>('/api/chat/conversations', token),

  getConversation: (token: string, id: string) =>
    apiJson<{
      conversation: {
        id: string;
        title: string;
        messages: Array<{
          id: string;
          role: 'user' | 'assistant';
          content: string;
          toolTraces?: ToolTraceEvent[];
          orderPreview?: OrderPreviewPayload | null;
          metadata?: { placedOrder?: Record<string, unknown> | null } | null;
          createdAt: string;
        }>;
      };
    }>(`/api/chat/conversations/${id}`, token),

  deleteConversation: (token: string, id: string) =>
    apiJson<{ deleted: boolean }>(`/api/chat/conversations/${id}`, token, { method: 'DELETE' }),
};

export async function streamChatMessage(params: {
  token: string;
  message: string;
  conversationId?: string | null;
  confirmationId?: string | null;
  highValueApproved?: boolean;
  onMeta?: (data: { conversation_id: string }) => void;
  onTrace?: (trace: ToolTraceEvent) => void;
  onToken?: (chunk: string) => void;
  onCart?: (cart: CartData) => void;
  onDone?: (data: {
    conversation_id: string;
    message_id: string;
    reply: string;
    tool_traces: ToolTraceEvent[];
    order_preview: OrderPreviewPayload | null;
    placed_order: Record<string, unknown> | null;
  }) => void;
  onError?: (errMessage: string) => void;
}): Promise<void> {
  const response = await fetch(`${API_URL}/api/chat/stream`, {
    method: 'POST',
    headers: getHeaders(params.token),
    body: JSON.stringify({
      message: params.message,
      conversation_id: params.conversationId || undefined,
      confirmation_id: params.confirmationId || undefined,
      high_value_approved: params.highValueApproved || false,
    }),
  });

  if (!response.ok || !response.body) {
    const errText = await response.text().catch(() => 'Stream failed');
    params.onError?.(errText);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const lines = part.split('\n');
      let event = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
      }
      if (!dataLine) continue;
      try {
        const parsed = JSON.parse(dataLine);
        if (event === 'meta') params.onMeta?.(parsed);
        else if (event === 'trace') params.onTrace?.(parsed);
        else if (event === 'token') params.onToken?.(parsed.text || '');
        else if (event === 'cart') params.onCart?.(parsed);
        else if (event === 'done') params.onDone?.(parsed);
        else if (event === 'error') params.onError?.(parsed.message || 'Chat error');
      } catch {
        // Skip malformed chunk
      }
    }
  }
}
