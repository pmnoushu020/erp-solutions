import type { ActionKey, ModuleKey, RolePermissionMatrix } from "@/lib/employees";

export const SESSION_COOKIE_NAME = "erp_session";
export const ACTIVE_WORKSPACE_COOKIE_NAME = "erp_active_workspace";
export const PLATFORM_OWNER_USERNAME = "superadmin";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const DEFAULT_DEV_SECRET = "erp-solutions-v1-hmac-session-secret-2026";
let warnedMissingSecret = false;

function getSecret(): string {
  const configured = process.env.AUTH_SECRET;
  if (configured && configured.length >= 16) return configured;
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[Security] AUTH_SECRET is not set in production environment variables. Set a strong random AUTH_SECRET."
    );
  }
  return configured || DEFAULT_DEV_SECRET;
}

export interface SessionPayload {
  userId: string;
  workspaceId: string;
  username: string;
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let str = "";
  for (let i = 0; i < bytes.length; i += 1) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function hmacSign(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const body = toBase64Url(jsonBytes);
  const sig = await hmacSign(body);
  return `${body}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const expectedSig = await hmacSign(body);
    if (sig.length !== expectedSig.length) return null;
    let diff = 0;
    for (let i = 0; i < sig.length; i += 1) {
      diff |= sig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
    }
    if (diff !== 0) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(body));
    const parsed = JSON.parse(decoded) as SessionPayload;
    if (!parsed?.userId || !parsed?.workspaceId || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function pathToModuleKey(pathname: string): ModuleKey | null {
  if (pathname === "/" || pathname.startsWith("/dashboard")) return "dashboard";
  if (pathname.startsWith("/sales")) return "sales";
  if (pathname.startsWith("/clients")) return "clients";
  if (pathname.startsWith("/inventory")) return "inventory";
  if (pathname.startsWith("/purchases")) return "purchases";
  if (pathname.startsWith("/finance")) return "finance";
  if (pathname.startsWith("/accounting")) return "accounting";
  if (pathname.startsWith("/employees") || pathname.startsWith("/hr-payroll")) return "employees";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/templates")) return "templates";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/ai-assistant")) return "ai_assistant";
  return null;
}

export interface ClientAuthUser {
  id: string;
  workspaceId: string;
  workspaceName?: string;
  workspaceSlug?: string;
  fullName: string;
  fullNameAr: string | null;
  username: string;
  email: string | null;
  phone: string | null;
  isSuperAdmin: boolean;
  isPlatformOwner: boolean;
  isActive: boolean;
  roleId: string | null;
  roleName: string | null;
  roleNameAr: string | null;
  employeeId: string | null;
  language: string;
  permissions: RolePermissionMatrix;
}

export function userCan(
  user: ClientAuthUser | null | undefined,
  moduleKey: ModuleKey,
  action: ActionKey = "view"
): boolean {
  if (!user || !user.isActive) return false;
  if (user.isSuperAdmin) return true;
  return Boolean(user.permissions?.[moduleKey]?.[action]);
}
