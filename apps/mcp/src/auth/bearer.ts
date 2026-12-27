import {
  extractBearerToken,
  resolveUserFromToken,
  type AuthenticatedUserContext,
} from '@twiggy/database';

export async function authenticateMcpBearer(
  authorizationHeader: string | undefined | null,
): Promise<{ ok: true; user: AuthenticatedUserContext } | { ok: false; status: number; error: string }> {
  const token = extractBearerToken(authorizationHeader);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Missing or malformed Authorization header. Expected: Authorization: Bearer <token>',
    };
  }

  try {
    const user = await resolveUserFromToken(token);
    return { ok: true, user };
  } catch (err) {
    return {
      ok: false,
      status: 401,
      error: `Invalid or expired bearer token: ${err instanceof Error ? err.message : 'unauthorized'}`,
    };
  }
}
