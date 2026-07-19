import cron from 'node-cron';
import * as urlModel from '../models/url.model.js';
import redisClient from '../config/redis.js';

/**
 * Periodically purges expired short URLs from Postgres.
 *
 * Note: correctness doesn't depend on this job — resolveShortCode
 * already refuses to serve an expired URL by checking expires_at on
 * every read, and findByOriginalUrl already excludes expired rows
 * from dedup matches. This job exists purely for housekeeping: keeping
 * the table from growing forever, and freeing up expired custom
 * aliases for reuse (createWithCustomAlias also reclaims individually
 * on conflict, so this is a backstop, not the only mechanism).
 */
export function startCleanupJob() {
    // Runs at the top of every hour. Expiration doesn't need
    // second-level precision, so hourly is a reasonable default.
    cron.schedule('0 * * * *', async () => {
        try {
            const deleted = await urlModel.deleteExpiredUrls();

            if (deleted.length === 0) return;

            console.log(`🧹 Cleanup job: removed ${deleted.length} expired URL(s)`);

            // Best-effort — these Redis keys would expire on their own via
            // TTL anyway (TTL is always capped to expires_at), this just
            // tidies up a little sooner. A failure here isn't worth crashing
            // the job over.
            await Promise.all(
                deleted.map((row) =>
                    redisClient.del(`url:${row.short_code}`).catch((err) => {
                        console.error(`Failed to evict cache for ${row.short_code}:`, err);
                    })
                )
            );
        } catch (err) {
            console.error('❌ Cleanup job failed:', err);
        }
    });

    console.log('🧹 Expired URL cleanup job scheduled (hourly)');
}