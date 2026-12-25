import { Prisma } from "@prisma/client";

/**
 * Computes the next unused sequential code (e.g. SUP-0001, PRD-0001, PI-0001)
 * using numeric ordering rather than alphabetical ordering and skipping any
 * already-used codes.
 */
export function pickNextSequentialCode(
  existingCodes: string[],
  prefix: string,
  padding = 4
): string {
  let maxNum = 0;
  const used = new Set(existingCodes);
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escapedPrefix}(\\d+)$`);

  for (const raw of existingCodes) {
    const match = raw.match(pattern);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  let seq = maxNum + 1;
  let candidate = `${prefix}${String(seq).padStart(padding, "0")}`;
  while (used.has(candidate)) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(padding, "0")}`;
  }
  return candidate;
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2002";
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Executes a record creation callback. When `manualCode` is omitted (`null`),
 * generates the next sequential code and retries if another concurrent request
 * claims that same code first (`P2002`). Manual codes fail immediately on
 * collision so the user is notified.
 */
export async function createWithAutoCodeRetry<T>(
  manualCode: string | null,
  generateCode: () => Promise<string>,
  createRecord: (code: string) => Promise<T>,
  maxAttempts = 5
): Promise<T> {
  if (manualCode !== null) {
    return createRecord(manualCode);
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const nextCode = await generateCode();
    try {
      return await createRecord(nextCode);
    } catch (err) {
      if (!isUniqueConstraintError(err) || attempt === maxAttempts - 1) {
        throw err;
      }
      lastError = err;
    }
  }
  throw lastError;
}
