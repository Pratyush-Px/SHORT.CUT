import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import redisClient from '../config/redis.js';

/**
 * Limits URL creation to prevent abuse (e.g. someone scripting thousands
 * of short URLs). Backed by Redis rather than in-memory storage, so the
 * limit is correctly shared even if you later run multiple instances of
 * this app behind a load balancer.
 */
export const createUrlLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute window
    max: 20, // 20 creation requests per IP per minute
    standardHeaders: true, // adds RateLimit-* response headers
    legacyHeaders: false,
    message: { error: 'Too many URLs created from this IP, please try again in a minute' },
    store: new RedisStore({
        // rate-limit-redis expects a sendCommand function — the redis v4+
        // client exposes exactly that, so this is just wiring, not custom logic.
        sendCommand: (...args) => redisClient.sendCommand(args),
    }),
});