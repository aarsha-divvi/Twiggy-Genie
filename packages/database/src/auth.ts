import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { CITY_CENTROIDS, normalizeAllergens, normalizeDiet, type DietType } from '@twiggy/shared';
import { prisma } from './client.js';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set (minimum 16 characters) in production.');
    }
    return 'dev-only-insecure-secret-change-in-env-twiggy-genie';
  }
  return secret;
}

export interface JwtClaims {
  sub: string;
  email: string;
  isEvalUser: boolean;
  jti: string;
}

export interface AuthenticatedUserContext {
  id: string;
  email: string;
  name: string;
  isEvalUser: boolean;
  diet: DietType;
  allergens: string[];
  city: string;
  budget: number;
  spicePreference: number;
  defaultAddress: {
    id: string;
    label: string;
    line1: string;
    city: string;
    lat: number;
    lng: number;
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(user: { id: string; email: string; isEvalUser: boolean }): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'];
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      isEvalUser: user.isEvalUser,
      jti: crypto.randomUUID(),
    },
    getJwtSecret(),
    { expiresIn },
  );
}

export function verifyAuthToken(token: string): JwtClaims {
  const decoded = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload;
  if (!decoded || typeof decoded.sub !== 'string') {
    throw new Error('Invalid token payload');
  }
  return {
    sub: decoded.sub,
    email: typeof decoded.email === 'string' ? decoded.email : '',
    isEvalUser: Boolean(decoded.isEvalUser),
    jti: typeof decoded.jti === 'string' ? decoded.jti : '',
  };
}

export function extractBearerToken(authHeader: string | undefined | null): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return null;
  return parts[1].trim() || null;
}

export function resolveCityCoordinates(city: string): { canonicalCity: string; lat: number; lng: number; area: string } {
  const found = Object.entries(CITY_CENTROIDS).find(
    ([name]) => name.toLowerCase() === city.trim().toLowerCase(),
  );
  if (found) {
    return { canonicalCity: found[0], ...found[1] };
  }
  return { canonicalCity: city.trim(), ...CITY_CENTROIDS.Bengaluru };
}

export async function getUserContextById(userId: string): Promise<AuthenticatedUserContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      addresses: {
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      },
    },
  });

  if (!user) return null;

  const city = user.profile?.city || 'Bengaluru';
  const centroid = resolveCityCoordinates(city);
  const addr = user.addresses[0];

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isEvalUser: user.isEvalUser,
    diet: normalizeDiet(user.profile?.diet || 'nonveg'),
    allergens: normalizeAllergens(user.profile?.allergens || []),
    city: centroid.canonicalCity,
    budget: user.profile?.budget ?? 500,
    spicePreference: user.profile?.spicePreference ?? 2,
    defaultAddress: addr
      ? {
          id: addr.id,
          label: addr.label,
          line1: addr.line1,
          city: addr.city,
          lat: addr.lat,
          lng: addr.lng,
        }
      : {
          id: 'default-centroid',
          label: 'Home',
          line1: centroid.area,
          city: centroid.canonicalCity,
          lat: centroid.lat,
          lng: centroid.lng,
        },
  };
}

export async function resolveUserFromToken(token: string): Promise<AuthenticatedUserContext> {
  const claims = verifyAuthToken(token);
  const ctx = await getUserContextById(claims.sub);
  if (!ctx) {
    throw new Error('User not found for token');
  }
  return ctx;
}

export async function createUserWithProfile(params: {
  name: string;
  email: string;
  password?: string;
  diet: string;
  allergens?: string[];
  city: string;
  budget: number;
  isEvalUser?: boolean;
}): Promise<{ user: AuthenticatedUserContext; token: string }> {
  const normalizedDiet = normalizeDiet(params.diet);
  const normalizedAllergens = normalizeAllergens(params.allergens || []);
  const cityInfo = resolveCityCoordinates(params.city);
  const rawPassword = params.password ?? crypto.randomBytes(24).toString('hex');
  const passwordHash = await hashPassword(rawPassword);

  const created = await prisma.user.create({
    data: {
      email: params.email.trim().toLowerCase(),
      name: params.name.trim(),
      passwordHash,
      isEvalUser: Boolean(params.isEvalUser),
      profile: {
        create: {
          diet: normalizedDiet,
          allergens: normalizedAllergens,
          city: cityInfo.canonicalCity,
          budget: params.budget,
        },
      },
      addresses: {
        create: {
          label: 'Home',
          line1: cityInfo.area,
          city: cityInfo.canonicalCity,
          lat: cityInfo.lat,
          lng: cityInfo.lng,
          isDefault: true,
        },
      },
      cart: {
        create: {},
      },
    },
  });

  const ctx = await getUserContextById(created.id);
  if (!ctx) {
    throw new Error('Failed to load newly created user profile');
  }
  const token = signAuthToken({ id: created.id, email: created.email, isEvalUser: created.isEvalUser });
  return { user: ctx, token };
}

/**
 * Exact automated evaluation contract implementation (`POST /api/eval/token`).
 * Always creates a brand-new isolated user + profile + address + cart + JWT token.
 */
export async function createEvalUserAndToken(input: {
  diet: string;
  allergens: string[];
  city: string;
  budget: number;
}): Promise<{ user: AuthenticatedUserContext; token: string }> {
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  const email = `eval-${uniqueSuffix}@eval.twiggygenie.local`;
  const name = `Eval User (${input.city})`;

  return createUserWithProfile({
    name,
    email,
    diet: input.diet,
    allergens: input.allergens,
    city: input.city,
    budget: input.budget,
    isEvalUser: true,
  });
}
