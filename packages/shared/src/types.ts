export type DietType = 'veg' | 'jain' | 'eggetarian' | 'nonveg';
export type VegType = 'veg' | 'egg' | 'nonveg';

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type ConfirmationStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'INVALIDATED';

export const ORDER_LIFECYCLE: OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const CANCELLABLE_STATUSES: OrderStatus[] = ['PLACED', 'ACCEPTED'];

export const SUPPORTED_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi',
  'Hyderabad',
  'Pune',
  'Chennai',
] as const;

export const CITY_CENTROIDS: Record<string, { lat: number; lng: number; area: string }> = {
  Bengaluru: { lat: 12.968, lng: 77.5871, area: 'Indiranagar, Bengaluru' },
  Mumbai: { lat: 19.059, lng: 72.8782, area: 'Bandra West, Mumbai' },
  Delhi: { lat: 28.6225, lng: 77.2146, area: 'Connaught Place, Delhi' },
  Hyderabad: { lat: 17.3892, lng: 78.4804, area: 'Banjara Hills, Hyderabad' },
  Pune: { lat: 18.5116, lng: 73.8745, area: 'Koregaon Park, Pune' },
  Chennai: { lat: 13.0689, lng: 80.2747, area: 'T. Nagar, Chennai' },
};

export interface ToolTraceEvent {
  id: string;
  tool: string;
  label: string;
  status: 'running' | 'completed' | 'blocked' | 'error';
  input?: Record<string, unknown>;
  summary?: string;
  durationMs?: number;
  timestamp: string;
}

export interface OrderPreviewPayload {
  confirmation_id: string;
  expires_at: string;
  restaurant: {
    id: string;
    name: string;
    cuisine: string;
    city: string;
    is_open: boolean;
  };
  items: Array<{
    dish_id: string;
    name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    veg_type: string;
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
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
  };
  guardrails: {
    diet_ok: boolean;
    allergens_ok: boolean;
    budget_ok: boolean;
    user_budget: number;
    requires_high_value_approval: boolean;
    warnings: string[];
  };
  delivery_address: {
    label: string;
    line1: string;
    city: string;
  };
  cart_hash: string;
}

export interface RawDatasetRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RawDatasetDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}
