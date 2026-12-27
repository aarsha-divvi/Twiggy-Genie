import { Router } from 'express';
import { EvalTokenRequestSchema, normalizeDiet } from '@twiggy/shared';
import { createEvalUserAndToken } from '@twiggy/database';

export const evalRouter = Router();

/**
 * EXACT AUTOMATED EVALUATION CONTRACT (NON-NEGOTIABLE):
 * POST /api/eval/token
 * Body: { diet: "veg"|"jain"|"eggetarian"|"nonveg", allergens: string[], city: string, budget: number }
 * Response: { token: "<generated-user-token>" }
 */
evalRouter.post('/token', async (req, res) => {
  const parsed = EvalTokenRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Invalid eval token request body.',
      issues: parsed.error.flatten(),
    });
    return;
  }

  try {
    // Validate supported diet strictly
    const diet = normalizeDiet(parsed.data.diet);
    const { token } = await createEvalUserAndToken({
      diet,
      allergens: parsed.data.allergens,
      city: parsed.data.city,
      budget: parsed.data.budget,
    });

    res.status(200).json({ token });
  } catch (err) {
    res.status(400).json({
      error: 'INVALID_EVAL_REQUEST',
      message: err instanceof Error ? err.message : 'Unable to create evaluation user token.',
    });
  }
});
