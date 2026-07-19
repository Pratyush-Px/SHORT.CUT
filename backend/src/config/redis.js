import { createClient } from 'redis';
import dotenv from 'dotenv';

dotenv.config();

const redisClient = createClient({
    url: process.env.REDIS_URL,
});

redisClient.on('error', (err) => {
    console.error('❌ Redis Client Error:', err);
});

redisClient.on('connect', () => {
    console.log('✅ Redis connected');
});

// Top-level await: this connection completes before this module
// finishes loading. That matters because rateLimiter.js creates a
// RedisStore at IMPORT time (not when the server actually starts),
// and ES module imports resolve before server.js's own code runs.
// Without this, the rate limiter would try to use Redis before it
// was connected, causing a "client is closed" crash on startup.
if (!redisClient.isOpen) {
    await redisClient.connect();
}

export default redisClient;