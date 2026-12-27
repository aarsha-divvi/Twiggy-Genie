import { z } from 'zod';

export const DietTypeSchema = z.enum(['veg', 'jain', 'eggetarian', 'nonveg']);

export const EvalTokenRequestSchema = z.object({
  diet: z.string().min(1),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(1),
  budget: z.number().positive().max(100000),
});

export const RegisterRequestSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  diet: z.string().optional().default('veg'),
  allergens: z.array(z.string()).optional().default([]),
  city: z.string().optional().default('Bengaluru'),
  budget: z.number().positive().optional().default(500),
});

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const UpdateProfileRequestSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  diet: z.string().optional(),
  allergens: z.array(z.string()).optional(),
  city: z.string().min(1).optional(),
  budget: z.number().positive().max(100000).optional(),
  spicePreference: z.number().int().min(0).max(5).optional(),
  defaultAddressLine1: z.string().min(3).max(200).optional(),
});

export const CreateAddressSchema = z.object({
  label: z.string().min(1).max(50).default('Home'),
  line1: z.string().min(3).max(250),
  city: z.string().min(1),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().optional().default(true),
});

// ============================================================================
// Exact 8 MCP Tool Schemas
// ============================================================================

export const SearchRestaurantsInputSchema = {
  city: z.string().optional().describe('City name (e.g., Bengaluru, Mumbai, Delhi, Hyderabad, Pune, Chennai). Defaults to user profile city if omitted.'),
  cuisine: z.string().optional().describe('Cuisine filter (e.g., South Indian, North Indian, Chinese, Biryani, Healthy, Desserts, Street Food, Seafood).'),
  query: z.string().optional().describe('Free-text search matching restaurant name or dish name.'),
  vegetarian: z.boolean().optional().describe('Filter to dishes compatible with vegetarian diet.'),
  jain_friendly: z.boolean().optional().describe('Filter to Jain-friendly dishes only.'),
  max_price: z.number().positive().optional().describe('Maximum dish price in INR.'),
  min_rating: z.number().min(0).max(5).optional().describe('Minimum restaurant rating (0 to 5).'),
  max_eta_minutes: z.number().positive().optional().describe('Maximum calculated delivery ETA in minutes (prep + travel).'),
  min_spice_level: z.number().int().min(0).max(5).optional().describe('Minimum dish spice level (0-5).'),
  max_spice_level: z.number().int().min(0).max(5).optional().describe('Maximum dish spice level (0-5).'),
  include_closed: z.boolean().optional().default(false).describe('Include closed restaurants in results (defaults to false).'),
  limit: z.number().int().min(1).max(50).optional().default(10).describe('Maximum restaurants to return.'),
};

export const GetMenuInputSchema = {
  restaurant_id: z.string().min(1).describe('Restaurant ID (e.g., R001).'),
  cuisine: z.string().optional().describe('Optional cuisine filter.'),
  vegetarian: z.boolean().optional().describe('Only vegetarian dishes.'),
  jain_friendly: z.boolean().optional().describe('Only Jain-friendly dishes.'),
  max_price: z.number().positive().optional().describe('Maximum dish price in INR.'),
  min_spice_level: z.number().int().min(0).max(5).optional().describe('Minimum spice level (0-5).'),
  max_spice_level: z.number().int().min(0).max(5).optional().describe('Maximum spice level (0-5).'),
  query: z.string().optional().describe('Search dish name.'),
  include_unsafe: z.boolean().optional().default(false).describe('If true, also list unsafe/restricted items marked with safety_blocked=true.'),
};

export const AddToCartInputSchema = {
  dish_id: z.string().min(1).describe('Exact dish ID from get_menu or search_restaurants (e.g., D0001).'),
  quantity: z.number().int().min(1).max(50).default(1).describe('Quantity to add (1-50).'),
  max_budget: z.number().positive().optional().describe('Optional per-request budget ceiling in INR.'),
  allow_over_budget_override: z.boolean().optional().default(false).describe('Internal flag only used after explicit user approval to exceed default budget.'),
};

export const ViewCartInputSchema = {};

export const PreviewOrderInputSchema = {
  max_budget: z.number().positive().optional().describe('Optional per-request budget cap to validate against.'),
  delivery_note: z.string().max(250).optional().describe('Optional delivery instruction note (cannot change address).'),
};

export const PlaceOrderInputSchema = {
  confirmation_id: z.string().min(1).describe('Single-use confirmation ID returned by preview_order for the current unchanged cart.'),
  high_value_approved: z.boolean().optional().default(false).describe('Must be true when order total exceeds ₹2,000 after explicit user re-approval.'),
};

export const TrackOrderInputSchema = {
  order_id: z.string().min(1).describe('Order ID belonging to the authenticated user.'),
};

export const CancelOrderInputSchema = {
  order_id: z.string().min(1).describe('Order ID belonging to the authenticated user.'),
  reason: z.string().max(200).optional().describe('Optional cancellation reason.'),
};
