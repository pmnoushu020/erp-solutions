interface RateLimitBucket {
  failures: number[];
  lockedUntil: number;
}

const buckets = new Map<string, RateLimitBucket>();

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILURES = 8;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

function pruneBucket(bucket: RateLimitBucket, now: number) {
  bucket.failures = bucket.failures.filter((ts) => now - ts < WINDOW_MS);
  if (bucket.lockedUntil && bucket.lockedUntil <= now) {
    bucket.lockedUntil = 0;
  }
}

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket) return { allowed: true, retryAfterSeconds: 0 };

  pruneBucket(bucket, now);
  if (bucket.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(key: string): {
  locked: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
} {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { failures: [], lockedUntil: 0 };
  pruneBucket(bucket, now);
  bucket.failures.push(now);

  if (bucket.failures.length >= MAX_FAILURES) {
    bucket.lockedUntil = now + LOCKOUT_MS;
    buckets.set(key, bucket);
    return {
      locked: true,
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000),
      remainingAttempts: 0,
    };
  }

  buckets.set(key, bucket);
  return {
    locked: false,
    retryAfterSeconds: 0,
    remainingAttempts: MAX_FAILURES - bucket.failures.length,
  };
}

export function clearLoginFailures(key: string) {
  buckets.delete(key);
}
