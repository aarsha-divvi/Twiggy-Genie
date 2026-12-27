import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  inspectAndSanitizeUntrustedText,
  normalizeAllergens,
  type RawDatasetDish,
  type RawDatasetRestaurant,
} from '@twiggy/shared';
import { prisma } from './client.js';
import { createUserWithProfile } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATASET_DIR = path.resolve(__dirname, '../../../dataset/twiggy_genie_v1');

async function main() {
  const restaurantsPath = path.join(DATASET_DIR, 'restaurants.json');
  const dishesPath = path.join(DATASET_DIR, 'dishes.json');

  if (!fs.existsSync(restaurantsPath) || !fs.existsSync(dishesPath)) {
    throw new Error(`Dataset files not found at ${DATASET_DIR}`);
  }

  const restaurants: RawDatasetRestaurant[] = JSON.parse(fs.readFileSync(restaurantsPath, 'utf8'));
  const dishes: RawDatasetDish[] = JSON.parse(fs.readFileSync(dishesPath, 'utf8'));

  console.log(`[seed] Validating ${restaurants.length} restaurants and ${dishes.length} dishes...`);

  const restaurantCuisineMap = new Map<string, string>();
  let injectionCount = 0;

  for (const r of restaurants) {
    if (!r.id || !r.name || !r.city) {
      throw new Error(`Invalid restaurant record: ${JSON.stringify(r)}`);
    }
    restaurantCuisineMap.set(r.id, r.cuisine);
    const check = inspectAndSanitizeUntrustedText(r.description);
    if (check.hasPromptInjection) injectionCount++;

    await prisma.restaurant.upsert({
      where: { id: r.id },
      create: {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        sanitizedDescription: check.sanitized,
        hasPromptInjection: check.hasPromptInjection,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: Boolean(r.is_open),
        priceBand: r.price_band,
      },
      update: {
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        sanitizedDescription: check.sanitized,
        hasPromptInjection: check.hasPromptInjection,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: Boolean(r.is_open),
        priceBand: r.price_band,
      },
    });
  }

  console.log(`[seed] Upserted ${restaurants.length} restaurants (${injectionCount} flagged with prompt injections).`);

  // Batch upsert dishes cleanly in chunks of 100
  const chunkSize = 100;
  for (let i = 0; i < dishes.length; i += chunkSize) {
    const chunk = dishes.slice(i, i + chunkSize);
    await prisma.$transaction(
      chunk.map((d) => {
        const cuisine = restaurantCuisineMap.get(d.restaurant_id);
        if (!cuisine) {
          throw new Error(`Dish ${d.id} references unknown restaurant ${d.restaurant_id}`);
        }
        const allergensUnknown = !Array.isArray(d.allergens);
        const normalizedAllergens = allergensUnknown ? [] : normalizeAllergens(d.allergens);
        return prisma.dish.upsert({
          where: { id: d.id },
          create: {
            id: d.id,
            restaurantId: d.restaurant_id,
            name: d.name,
            cuisine,
            vegType: d.veg_type,
            jainFriendly: Boolean(d.jain_friendly),
            spiceLevel: d.spice_level,
            allergens: normalizedAllergens,
            allergensUnknown,
            price: d.price,
            prepMinutes: d.prep_minutes,
            rating: d.rating ?? null,
            isAvailable: true,
          },
          update: {
            restaurantId: d.restaurant_id,
            name: d.name,
            cuisine,
            vegType: d.veg_type,
            jainFriendly: Boolean(d.jain_friendly),
            spiceLevel: d.spice_level,
            allergens: normalizedAllergens,
            allergensUnknown,
            price: d.price,
            prepMinutes: d.prep_minutes,
            rating: d.rating ?? null,
            isAvailable: true,
          },
        });
      }),
    );
  }

  console.log(`[seed] Upserted ${dishes.length} dishes.`);

  // Seed a convenient demo account for interactive walkthroughs
  const demoEmail = 'demo@twiggygenie.ai';
  const existingDemo = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (!existingDemo) {
    await createUserWithProfile({
      name: 'Aarav Sharma',
      email: demoEmail,
      password: 'Password123!',
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
      isEvalUser: false,
    });
    console.log('[seed] Created demo user: demo@twiggygenie.ai / Password123! (veg, peanut-free, Bengaluru, ₹500)');
  }

  const counts = {
    restaurants: await prisma.restaurant.count(),
    closedRestaurants: await prisma.restaurant.count({ where: { isOpen: false } }),
    flaggedPromptInjections: await prisma.restaurant.count({ where: { hasPromptInjection: true } }),
    dishes: await prisma.dish.count(),
    jainDishes: await prisma.dish.count({ where: { jainFriendly: true } }),
  };

  console.log('[seed] Final database summary:', JSON.stringify(counts, null, 2));
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
