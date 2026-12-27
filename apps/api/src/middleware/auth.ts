import type { Request, Response, NextFunction } from 'express';
import {
  extractBearerToken,
  resolveUserFromToken,
  type AuthenticatedUserContext,
} from '@twiggy/database';

export interface AuthedRequest extends Request {
  user?: AuthenticatedUserContext;
  bearerToken?: string;
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req.headers.authorization)
    || (typeof req.query.token === 'string' ? req.query.token : null);

  if (!token) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication required. Provide Authorization: Bearer <token>.',
    });
    return;
  }

  try {
    const user = await resolveUserFromToken(token);
    req.user = user;
    req.bearerToken = token;
    next();
  } catch (err) {
    res.status(401).json({
      error: 'INVALID_TOKEN',
      message: err instanceof Error ? err.message : 'Invalid or expired authentication token.',
    });
  }
}
