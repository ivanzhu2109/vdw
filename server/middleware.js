export function createRateLimiter({ limit = 60, windowMs = 60_000 } = {}) {
  const buckets = new Map();

  return function rateLimiter(req, res, next) {
    const key = req.get('x-user-id') || req.ip || 'anonymous';
    const now = Date.now();
    const bucket = buckets.get(key) ?? { count: 0, startedAt: now };

    if (now - bucket.startedAt >= windowMs) {
      bucket.count = 0;
      bucket.startedAt = now;
    }

    bucket.count += 1;
    buckets.set(key, bucket);

    if (bucket.count > limit) {
      res.status(429).json({
        error: 'rate_limited',
        message: 'Simulation request budget exceeded.',
      });
      return;
    }

    next();
  };
}

export function createReplayGuard({ windowMs = 60_000 } = {}) {
  const seen = new Map();

  return function replayGuard(req, res, next) {
    const signature = req.get('x-request-signature');

    if (!signature) {
      next();
      return;
    }

    const now = Date.now();
    for (const [key, timestamp] of seen.entries()) {
      if (now - timestamp > windowMs) {
        seen.delete(key);
      }
    }

    const previousSeenAt = seen.get(signature);
    if (previousSeenAt && now - previousSeenAt <= windowMs) {
      res.status(409).json({
        error: 'duplicate_request',
        message: 'Duplicate request signature rejected.',
      });
      return;
    }

    seen.set(signature, now);
    next();
  };
}
