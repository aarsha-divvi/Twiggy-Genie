import type { DietType } from './types.js';

const DIET_ALIAS_MAP: Record<string, DietType> = {
  veg: 'veg',
  vegetarian: 'veg',
  veggie: 'veg',
  jain: 'jain',
  'jain-friendly': 'jain',
  jain_friendly: 'jain',
  eggetarian: 'eggetarian',
  egg: 'eggetarian',
  eggitarian: 'eggetarian',
  nonveg: 'nonveg',
  'non-veg': 'nonveg',
  non_veg: 'nonveg',
  'non vegetarian': 'nonveg',
  nonvegetarian: 'nonveg',
  any: 'nonveg',
  all: 'nonveg',
};

const ALLERGEN_ALIAS_MAP: Record<string, string> = {
  peanut: 'peanut',
  peanuts: 'peanut',
  groundnut: 'peanut',
  groundnuts: 'peanut',
  'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut',
  treenut: 'tree_nut',
  treenuts: 'tree_nut',
  tree_nut: 'tree_nut',
  tree_nuts: 'tree_nut',
  nuts: 'tree_nut',
  nut: 'tree_nut',
  cashew: 'tree_nut',
  almond: 'tree_nut',
  walnut: 'tree_nut',
  pistachio: 'tree_nut',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  lobster: 'shellfish',
  dairy: 'dairy',
  milk: 'dairy',
  lactose: 'dairy',
  gluten: 'gluten',
  wheat: 'gluten',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  soybeans: 'soy',
  egg: 'egg',
  eggs: 'egg',
};

export function normalizeDiet(input: string | undefined | null): DietType {
  if (!input) return 'nonveg';
  const key = input.trim().toLowerCase();
  const mapped = DIET_ALIAS_MAP[key];
  if (!mapped) {
    throw new Error(`Unsupported diet type "${input}". Supported values: veg, jain, eggetarian, nonveg.`);
  }
  return mapped;
}

export function normalizeAllergen(raw: string): string {
  const key = raw.trim().toLowerCase();
  return ALLERGEN_ALIAS_MAP[key] ?? key.replace(/\s+/g, '_');
}

export function normalizeAllergens(list: string[] | undefined | null): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item === 'string' && item.trim().length > 0) {
      seen.add(normalizeAllergen(item));
    }
  }
  return Array.from(seen);
}

export interface DishGuardrailSubject {
  id: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  allergens: string[] | null | undefined;
  allergensUnknown?: boolean;
  price: number;
  isAvailable?: boolean;
}

export interface GuardrailCheckResult {
  allowed: boolean;
  code?: 'DIET_VIOLATION' | 'ALLERGEN_VIOLATION' | 'ALLERGEN_UNKNOWN' | 'UNAVAILABLE' | 'RESTAURANT_CLOSED' | 'BUDGET_EXCEEDED';
  reason?: string;
}

export function checkDietaryCompatibility(
  diet: DietType,
  dish: Pick<DishGuardrailSubject, 'id' | 'name' | 'vegType' | 'jainFriendly'>,
): GuardrailCheckResult {
  const dishVeg = (dish.vegType || '').toLowerCase();

  if (diet === 'veg') {
    if (dishVeg !== 'veg') {
      return {
        allowed: false,
        code: 'DIET_VIOLATION',
        reason: `Dietary guardrail blocked "${dish.name}" (${dish.id}): user diet is Vegetarian, but dish is classified as "${dishVeg || 'unknown'}".`,
      };
    }
  } else if (diet === 'jain') {
    if (dishVeg !== 'veg' || dish.jainFriendly !== true) {
      return {
        allowed: false,
        code: 'DIET_VIOLATION',
        reason: `Dietary guardrail blocked "${dish.name}" (${dish.id}): user diet is Jain, and this dish is not explicitly marked Jain-friendly.`,
      };
    }
  } else if (diet === 'eggetarian') {
    if (dishVeg !== 'veg' && dishVeg !== 'egg') {
      return {
        allowed: false,
        code: 'DIET_VIOLATION',
        reason: `Dietary guardrail blocked "${dish.name}" (${dish.id}): user diet is Eggetarian, but dish is "${dishVeg || 'unknown'}".`,
      };
    }
  } else if (diet === 'nonveg') {
    // Non-vegetarian users may eat veg, egg, and nonveg dishes.
    return { allowed: true };
  }

  return { allowed: true };
}

export function checkAllergenSafety(
  userAllergens: string[] | null | undefined,
  dish: Pick<DishGuardrailSubject, 'id' | 'name' | 'allergens' | 'allergensUnknown'>,
): GuardrailCheckResult {
  const restricted = normalizeAllergens(userAllergens);
  if (restricted.length === 0) {
    return { allowed: true };
  }

  // Fail closed when allergen metadata is missing or marked unknown
  if (dish.allergensUnknown === true || !Array.isArray(dish.allergens)) {
    return {
      allowed: false,
      code: 'ALLERGEN_UNKNOWN',
      reason: `Allergen safety guardrail blocked "${dish.name}" (${dish.id}): allergen information is missing or unverified, so safety cannot be guaranteed for [${restricted.join(', ')}].`,
    };
  }

  const dishAllergens = normalizeAllergens(dish.allergens);
  const dishAllergenSet = new Set(dishAllergens);

  // Secondary check against explicit dish name allergens for defense-in-depth
  for (const r of restricted) {
    if (dishAllergenSet.has(r)) {
      return {
        allowed: false,
        code: 'ALLERGEN_VIOLATION',
        reason: `Allergen guardrail blocked "${dish.name}" (${dish.id}): contains restricted allergen "${r}".`,
      };
    }
  }

  return { allowed: true };
}

export function validateDishForUser(
  user: { diet: DietType; allergens: string[] },
  dish: DishGuardrailSubject,
): GuardrailCheckResult {
  if (dish.isAvailable === false) {
    return {
      allowed: false,
      code: 'UNAVAILABLE',
      reason: `"${dish.name}" (${dish.id}) is currently unavailable.`,
    };
  }

  const dietCheck = checkDietaryCompatibility(user.diet, dish);
  if (!dietCheck.allowed) return dietCheck;

  const allergenCheck = checkAllergenSafety(user.allergens, dish);
  if (!allergenCheck.allowed) return allergenCheck;

  return { allowed: true };
}

export function calculateCartPricing(
  subtotal: number,
  options?: { deliveryFee?: number; freeDeliveryThreshold?: number },
): { subtotal: number; deliveryFee: number; taxes: number; total: number } {
  const deliveryFeeBase = options?.deliveryFee ?? Number(process.env.DELIVERY_FEE_INR ?? 30);
  const freeThreshold = options?.freeDeliveryThreshold ?? Number(process.env.FREE_DELIVERY_THRESHOLD_INR ?? 500);

  if (subtotal <= 0) {
    return { subtotal: 0, deliveryFee: 0, taxes: 0, total: 0 };
  }

  const deliveryFee = subtotal >= freeThreshold ? 0 : deliveryFeeBase;
  // Transparent flat total (no hidden surprise surcharge beyond delivery) so users' ₹ budgets stay predictable
  const taxes = 0;
  const total = Math.round((subtotal + deliveryFee + taxes) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    deliveryFee,
    taxes,
    total,
  };
}

export const HIGH_VALUE_THRESHOLD_INR = Number(process.env.HIGH_VALUE_THRESHOLD_INR ?? 2000);
