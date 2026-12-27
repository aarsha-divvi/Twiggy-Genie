import { Router } from 'express';
import {
  CreateAddressSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  UpdateProfileRequestSchema,
  normalizeAllergens,
  normalizeDiet,
} from '@twiggy/shared';
import {
  createUserWithProfile,
  getUserContextById,
  prisma,
  resolveCityCoordinates,
  signAuthToken,
  verifyPassword,
} from '@twiggy/database';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const parsed = RegisterRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' });
    return;
  }

  try {
    const { user, token } = await createUserWithProfile({
      name: parsed.data.name,
      email,
      password: parsed.data.password,
      diet: parsed.data.diet,
      allergens: parsed.data.allergens,
      city: parsed.data.city,
      budget: parsed.data.budget,
      isEvalUser: false,
    });
    res.status(201).json({ user, token });
  } catch (err) {
    res.status(400).json({ error: 'REGISTER_FAILED', message: err instanceof Error ? err.message : 'Registration failed.' });
  }
});

authRouter.post('/login', async (req, res) => {
  const parsed = LoginRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const userRow = await prisma.user.findUnique({ where: { email } });
  if (!userRow) {
    res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    return;
  }

  const ok = await verifyPassword(parsed.data.password, userRow.passwordHash);
  if (!ok) {
    res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    return;
  }

  const user = await getUserContextById(userRow.id);
  const token = signAuthToken({ id: userRow.id, email: userRow.email, isEvalUser: userRow.isEvalUser });
  res.json({ user, token });
});

authRouter.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user!.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
  res.json({ user: req.user, addresses });
});

authRouter.patch('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = UpdateProfileRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
    return;
  }

  const userId = req.user!.id;
  try {
    if (parsed.data.name) {
      await prisma.user.update({ where: { id: userId }, data: { name: parsed.data.name.trim() } });
    }

    const profileData: Record<string, unknown> = {};
    if (parsed.data.diet !== undefined) profileData.diet = normalizeDiet(parsed.data.diet);
    if (parsed.data.allergens !== undefined) profileData.allergens = normalizeAllergens(parsed.data.allergens);
    if (parsed.data.budget !== undefined) profileData.budget = parsed.data.budget;
    if (parsed.data.spicePreference !== undefined) profileData.spicePreference = parsed.data.spicePreference;

    if (parsed.data.city !== undefined) {
      const cityInfo = resolveCityCoordinates(parsed.data.city);
      profileData.city = cityInfo.canonicalCity;

      // Keep default address synced to city centroid if user changed city
      const defaultAddr = await prisma.address.findFirst({ where: { userId, isDefault: true } });
      if (defaultAddr) {
        await prisma.address.update({
          where: { id: defaultAddr.id },
          data: {
            city: cityInfo.canonicalCity,
            line1: parsed.data.defaultAddressLine1 || cityInfo.area,
            lat: cityInfo.lat,
            lng: cityInfo.lng,
          },
        });
      }
    } else if (parsed.data.defaultAddressLine1) {
      const defaultAddr = await prisma.address.findFirst({ where: { userId, isDefault: true } });
      if (defaultAddr) {
        await prisma.address.update({
          where: { id: defaultAddr.id },
          data: { line1: parsed.data.defaultAddressLine1 },
        });
      }
    }

    if (Object.keys(profileData).length > 0) {
      await prisma.userProfile.upsert({
        where: { userId },
        create: { userId, ...profileData },
        update: profileData,
      });
    }

    const updated = await getUserContextById(userId);
    res.json({ user: updated });
  } catch (err) {
    res.status(400).json({ error: 'UPDATE_FAILED', message: err instanceof Error ? err.message : 'Profile update failed.' });
  }
});

authRouter.get('/addresses', requireAuth, async (req: AuthedRequest, res) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user!.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
  res.json({ addresses });
});

authRouter.post('/addresses', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = CreateAddressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
    return;
  }

  const cityInfo = resolveCityCoordinates(parsed.data.city);
  const address = await prisma.$transaction(async (tx) => {
    if (parsed.data.isDefault) {
      await tx.address.updateMany({ where: { userId: req.user!.id }, data: { isDefault: false } });
    }
    return tx.address.create({
      data: {
        userId: req.user!.id,
        label: parsed.data.label,
        line1: parsed.data.line1,
        city: cityInfo.canonicalCity,
        lat: parsed.data.lat ?? cityInfo.lat,
        lng: parsed.data.lng ?? cityInfo.lng,
        isDefault: Boolean(parsed.data.isDefault),
      },
    });
  });

  res.status(201).json({ address });
});
