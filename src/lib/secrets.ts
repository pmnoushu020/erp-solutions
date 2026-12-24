import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const PREFIX = "enc$v1$";
const FALLBACK_KEY_MATERIAL = "erp-solutions-v1-hmac-session-secret-2026";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.AUTH_SECRET || process.env.DATABASE_URL || FALLBACK_KEY_MATERIAL;
  return createHash("sha256").update(secret).digest();
}

/**
 * Encrypts sensitive strings (API keys, SMTP passwords) using AES-256-GCM
 * before persisting to PostgreSQL JSON settings.
 */
export function encryptSecret(plain: string): string {
  const trimmed = plain.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith(PREFIX)) return trimmed;

  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("hex")}$${tag.toString("hex")}$${encrypted.toString("hex")}`;
}

/**
 * Decrypts AES-256-GCM values prefixed with `enc$v1$`.
 * Returns legacy plaintext values untouched for backward compatibility.
 */
export function decryptSecret(stored: string): string {
  if (!stored || typeof stored !== "string") return "";
  if (!stored.startsWith(PREFIX)) return stored;

  const rest = stored.slice(PREFIX.length);
  const parts = rest.split("$");
  if (parts.length !== 3) return "";

  try {
    const [ivHex, tagHex, dataHex] = parts;
    const key = getEncryptionKey();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function isEncryptedSecret(value: string): boolean {
  return typeof value === "string" && value.startsWith(PREFIX);
}
