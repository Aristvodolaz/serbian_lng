import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

// Fixed-window, per-IP in-memory limiter for the auth endpoints.
// shortcut: state is per-process; swap for @nestjs/throttler + Redis when the API runs as multiple instances.
const RULES: { path: string; limit: number; windowMs: number }[] = [
  { path: '/auth/login', limit: 10, windowMs: 15 * 60_000 },
  { path: '/auth/register', limit: 5, windowMs: 60 * 60_000 },
  { path: '/auth/refresh', limit: 60, windowMs: 15 * 60_000 },
];

// nginx appends to X-Forwarded-For, so the leftmost entry is
// client-controlled and the last entry is the address nginx actually saw.
function clientIp(req: Request): string {
  const raw = req.headers['x-forwarded-for'];
  const header = Array.isArray(raw) ? raw.join(',') : raw;
  const entries = header
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return entries?.[entries.length - 1] ?? req.ip ?? 'unknown';
}

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private buckets = new Map<string, Bucket>();

  use(req: Request, res: Response, next: NextFunction): void {
    // Express routing is case-insensitive and matches trailing slashes,
    // so normalize before the exact-match rule lookup.
    const path = req.path.toLowerCase().replace(/\/+$/, '') || '/';
    const rule = RULES.find((r) => path === r.path);
    if (!rule) {
      next();
      return;
    }

    const now = Date.now();
    const key = `${clientIp(req)}:${rule.path}`;
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + rule.windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;

    if (this.buckets.size > 10_000) {
      for (const [k, b] of this.buckets) {
        if (b.resetAt <= now) this.buckets.delete(k);
      }
      // Still over cap: shed the bucket closest to expiry (never this
      // request's), so a flood bounds the map without resetting live windows.
      let victim: string | null = null;
      let victimResetAt = Infinity;
      for (const [k, b] of this.buckets) {
        if (k !== key && b.resetAt < victimResetAt) {
          victim = k;
          victimResetAt = b.resetAt;
        }
      }
      if (victim) this.buckets.delete(victim);
    }

    if (bucket.count > rule.limit) {
      res.setHeader('Retry-After', Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)));
      res.status(429).json({ statusCode: 429, message: 'Too many requests' });
      return;
    }
    next();
  }
}
