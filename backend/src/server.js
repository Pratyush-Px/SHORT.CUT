import dotenv from 'dotenv';
import app from './app.js';
import pool from './config/db.js';
import redisClient from './config/redis.js';
import { startCleanupJob } from './jobs/cleanupExpiredUrls.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

// Render (and most hosts) put your app behind a reverse proxy. Without
// this, Express sees every request as coming from the proxy's IP, which
// breaks the rate limiter (everyone would share one limit) and any
// IP-based logic. '1' means "trust the first proxy hop" — correct for
// a single reverse-proxy setup like Render.
app.set('trust proxy', 1);

async function startServer() {
    try {
        await pool.query('SELECT 1');
        console.log('✅ Postgres connection verified');

        startCleanupJob();

        const server = app.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
        });

        // Graceful shutdown — close DB/Redis connections cleanly on deploy
        // restarts instead of dropping them abruptly.
        const shutdown = async (signal) => {
            console.log(`\n${signal} received, shutting down gracefully...`);
            server.close(async () => {
                await pool.end();
                await redisClient.quit();
                console.log('✅ Cleaned up connections, exiting.');
                process.exit(0);
            });
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));
    } catch (err) {
        console.error('❌ Failed to start server:', err);
        process.exit(1);
    }
}

startServer();