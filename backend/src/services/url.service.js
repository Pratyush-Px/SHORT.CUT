import * as urlModel from '../models/url.model.js';
import redisClient from '../config/redis.js';
import { generateShortCode, generateDeleteToken } from '../utils/shortCode.js';
import { isValidUrl, isValidAlias, parseExpiresInDays } from '../utils/validators.js';
import {
    BadRequestError,
    NotFoundError,
    ConflictError,
    GoneError,
    ForbiddenError,
} from '../utils/errors.js';

const CACHE_TTL_SECONDS = 60 * 60 * 24; // 24 hours — default/max cache lifetime
const MAX_GENERATION_ATTEMPTS = 5;

/**
 * Creates a new short URL.
 *
 * IMPORTANT: every call creates a brand-new row, even if the exact same
 * original URL has been shortened before. We deliberately do NOT dedupe
 * on original_url — a shared short code would mean a shared delete
 * token, which means one user's link belongs to (and can be deleted by)
 * someone else's request. Ownership has to be 1:1 with a created link,
 * so every submission gets its own short code and its own delete token,
 * independent of anyone else who happened to shorten the same URL.
 *
 * - Custom alias: attempts a fresh insert with that exact code. If the
 *   alias is taken by a LIVE url -> 409 Conflict. If taken by an
 *   EXPIRED url, we reclaim it (delete the dead row) and retry once.
 * - No custom alias: generates a random code with collision retry.
 */
export async function shortenUrl({ originalUrl, customAlias, expiresInDays }) {
    if (!originalUrl || !isValidUrl(originalUrl)) {
        throw new BadRequestError('A valid URL is required');
    }

    let expiresAt;
    try {
        expiresAt = parseExpiresInDays(expiresInDays);
    } catch (err) {
        throw new BadRequestError(err.message);
    }

    if (customAlias) {
        if (!isValidAlias(customAlias)) {
            throw new BadRequestError(
                'Custom alias must be 3-30 characters, using only letters, numbers, hyphens, or underscores'
            );
        }
        return await createWithCustomAlias(customAlias, originalUrl, expiresAt);
    }

    for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
        const shortCode = generateShortCode();

        try {
            return await urlModel.createUrl(shortCode, originalUrl, expiresAt, generateDeleteToken());
        } catch (err) {
            if (err.code === '23505') {
                continue; // collision — try again with a new code
            }
            throw err;
        }
    }

    throw new Error('Failed to generate a unique short code, please try again');
}

/**
 * Handles custom alias creation, including reclaiming an expired alias.
 */
async function createWithCustomAlias(customAlias, originalUrl, expiresAt) {
    try {
        return await urlModel.createUrl(customAlias, originalUrl, expiresAt, generateDeleteToken());
    } catch (err) {
        if (err.code !== '23505') throw err;

        const conflicting = await urlModel.findByShortCode(customAlias);

        if (conflicting && isExpired(conflicting.expires_at)) {
            await urlModel.deleteByShortCode(customAlias);
            await redisClient.del(`url:${customAlias}`);

            try {
                return await urlModel.createUrl(
                    customAlias,
                    originalUrl,
                    expiresAt,
                    generateDeleteToken()
                );
            } catch (retryErr) {
                if (retryErr.code === '23505') {
                    throw new ConflictError(`Alias "${customAlias}" is already taken`);
                }
                throw retryErr;
            }
        }

        throw new ConflictError(`Alias "${customAlias}" is already taken`);
    }
}

/**
 * Resolves a short code to its original URL using the cache-aside pattern.
 */
export async function resolveShortCode(shortCode) {
    const cacheKey = `url:${shortCode}`;

    const cachedUrl = await redisClient.get(cacheKey);

    if (cachedUrl) {
        incrementClickCountSafely(shortCode);
        return cachedUrl;
    }

    const record = await urlModel.findByShortCode(shortCode);

    if (!record) {
        throw new NotFoundError('Short URL not found');
    }

    if (isExpired(record.expires_at)) {
        throw new GoneError('This short URL has expired');
    }

    const ttl = computeCacheTtl(record.expires_at);
    if (ttl > 0) {
        await redisClient.set(cacheKey, record.original_url, { EX: ttl });
    }

    incrementClickCountSafely(shortCode);

    return record.original_url;
}

export async function getUrlStats(shortCode) {
    const record = await urlModel.findByShortCode(shortCode);

    if (!record) {
        throw new NotFoundError('Short URL not found');
    }

    return record;
}

export async function deleteUrl(shortCode, providedToken) {
    if (!providedToken) {
        throw new BadRequestError('A delete token is required');
    }

    const record = await urlModel.findByShortCode(shortCode);

    if (!record) {
        throw new NotFoundError('Short URL not found');
    }

    if (record.delete_token !== providedToken) {
        throw new ForbiddenError('Invalid delete token');
    }

    await urlModel.deleteByShortCode(shortCode);
    await redisClient.del(`url:${shortCode}`);

    return record;
}

function isExpired(expiresAt) {
    return expiresAt !== null && new Date(expiresAt) <= new Date();
}

function computeCacheTtl(expiresAt) {
    if (!expiresAt) return CACHE_TTL_SECONDS;
    const secondsUntilExpiry = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.min(CACHE_TTL_SECONDS, secondsUntilExpiry);
}

function incrementClickCountSafely(shortCode) {
    urlModel.incrementClickCount(shortCode).catch((err) => {
        console.error(`Failed to increment click count for ${shortCode}:`, err);
    });
}