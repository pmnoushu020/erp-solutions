import { NextResponse } from "next/server";
import type { ActionKey, ModuleKey } from "@/lib/employees";
import type { ClientAuthUser } from "@/lib/auth-shared";
import { requireAuthorizedUser } from "@/lib/auth";

/**
 * Authorize a request if the signed-in user holds ANY of the listed
 * `(moduleKey, action)` permissions. Returns 401 immediately if unauthenticated.
 */
export async function requireAnyAuthorizedUser(
  checks: Array<[ModuleKey, ActionKey]>
): Promise<
  | { user: ClientAuthUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  if (checks.length === 0) {
    return requireAuthorizedUser();
  }

  let firstForbidden: NextResponse | null = null;
  for (const [moduleKey, action] of checks) {
    const auth = await requireAuthorizedUser(moduleKey, action);
    if (!auth.errorResponse) {
      return auth;
    }
    if (auth.errorResponse.status === 401) {
      return auth;
    }
    if (!firstForbidden) {
      firstForbidden = auth.errorResponse;
    }
  }

  return {
    user: null,
    errorResponse:
      firstForbidden ??
      NextResponse.json(
        { error: "Forbidden: insufficient permissions." },
        { status: 403 }
      ),
  };
}
