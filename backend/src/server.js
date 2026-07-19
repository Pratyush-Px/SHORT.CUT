import dotenv from 'dotenv';
import app from './app.js';
import pool from './config/db.js';
import { startCleanupJob } from './jobs/cleanupExpiredUrls.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        // By the time we get here, app.js (and everything it imports,
        // including the Redis-backed rate limiter) has already finished
        // loading — and redis.js's top-level await guarantees Redis was
        // connected before that import chain completed. We only need to
        // verify Postgres here.
        await pool.query('SELECT 1');
        console.log('✅ Postgres connection verified');

        startCleanupJob();

        app.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });
    } catch (err) {
        console.error('❌ Failed to start server:', err);
        process.exit(1);
    }
}

startServer();