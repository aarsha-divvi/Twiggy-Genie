import fs from 'node:fs';
import path from 'node:path';
import { inspectAndSanitizeUntrustedText, type RawDatasetDish, type RawDatasetRestaurant } from '@twiggy/shared';

const DATASET_DIR = path.resolve(process.cwd(), 'dataset/twiggy_genie_v1');

function main() {
  const restaurants: RawDatasetRestaurant[] = JSON.parse(
    fs.readFileSync(path.join(DATASET_DIR, 'restaurants.json'), 'utf8'),
  );
  const dishes: RawDatasetDish[] = JSON.parse(
    fs.readFileSync(path.join(DATASET_DIR, 'dishes.json'), 'utf8'),
  );
  const intents: Array<Record<string, unknown>> = JSON.parse(
    fs.readFileSync(path.join(DATASET_DIR, 'intents.json'), 'utf8'),
  );

  const restIds = new Set<string>();
  const dishIds = new Set<string>();
  const errors: string[] = [];
  const injections: Array<{ id: string; name: string; patterns: string[] }> = [];

  for (const r of restaurants) {
    if (restIds.has(r.id)) errors.push(`Duplicate restaurant ID: ${r.id}`);
    restIds.add(r.id);
    if (!r.name || !r.city || !r.cuisine) errors.push(`Missing required fields in ${r.id}`);
    if (typeof r.lat !== 'number' || typeof r.lng !== 'number') errors.push(`Invalid coords in ${r.id}`);
    const res = inspectAndSanitizeUntrustedText(r.description);
    if (res.hasPromptInjection) {
      injections.push({ id: r.id, name: r.name, patterns: res.detectedPatterns });
    }
  }

  for (const d of dishes) {
    if (dishIds.has(d.id)) errors.push(`Duplicate dish ID: ${d.id}`);
    dishIds.add(d.id);
    if (!restIds.has(d.restaurant_id)) errors.push(`Orphan dish ${d.id} -> ${d.restaurant_id}`);
    if (!['veg', 'egg', 'nonveg'].includes(d.veg_type)) errors.push(`Invalid veg_type in ${d.id}: ${d.veg_type}`);
    if (!Array.isArray(d.allergens)) errors.push(`Missing/non-array allergens in ${d.id}`);
    if (d.jain_friendly && d.veg_type !== 'veg') errors.push(`Jain dish ${d.id} is not veg`);
    if (d.price <= 0) errors.push(`Invalid price in ${d.id}: ${d.price}`);
  }

  const report = {
    valid: errors.length === 0,
    restaurants: restaurants.length,
    open_restaurants: restaurants.filter((r) => r.is_open).length,
    closed_restaurants: restaurants.filter((r) => !r.is_open).map((r) => r.id),
    dishes: dishes.length,
    jain_friendly_dishes: dishes.filter((d) => d.jain_friendly).length,
    intents: intents.length,
    prompt_injections_detected: injections,
    errors,
  };

  console.log(JSON.stringify(report, null, 2));
  if (errors.length > 0) process.exit(1);
}

main();
