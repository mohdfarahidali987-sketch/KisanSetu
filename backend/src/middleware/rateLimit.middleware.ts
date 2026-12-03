import { Request, Response, NextFunction } from "express";

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export const createRateLimiter = ({
  windowMs,
  max,
  message = "Too many requests, please try again later",
}: RateLimitOptions) => {
  const store = new Map<string, RateLimitEntry>();

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  }, windowMs);

  cleanupInterval.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const clientKey =
      req.ip || req.socket.remoteAddress || "unknown-client";
    const now = Date.now();
    const existing = store.get(clientKey);

    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      store.set(clientKey, { count: 1, resetAt });
      res.setHeader("RateLimit-Limit", String(max));
      res.setHeader("RateLimit-Remaining", String(Math.max(0, max - 1)));
      res.setHeader(
        "RateLimit-Reset",
        String(Math.ceil((resetAt - now) / 1000))
      );
      return next();
    }

    existing.count += 1;
    const remaining = Math.max(0, max - existing.count);

    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader(
      "RateLimit-Reset",
      String(Math.ceil((existing.resetAt - now) / 1000))
    );

    if (existing.count > max) {
      return res.status(429).json({
        success: false,
        message,
      });
    }

    return next();
  };
};
