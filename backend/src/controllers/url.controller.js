import * as urlService from '../services/url.service.js';

/**
 * POST /api/urls
 * Body: {
 *   "url": "https://example.com/some/long/path",
 *   "customAlias": "my-link",     // optional
 *   "expiresInDays": 7            // optional
 * }
 */
export async function createShortUrl(req, res, next) {
    try {
        const { url, customAlias, expiresInDays } = req.body;

        const record = await urlService.shortenUrl({
            originalUrl: url,
            customAlias,
            expiresInDays,
        });

        const shortUrl = `${process.env.BASE_URL}/${record.short_code}`;

        const response = {
            shortCode: record.short_code,
            shortUrl,
            originalUrl: record.original_url,
            createdAt: record.created_at,
            expiresAt: record.expires_at,
        };

        // delete_token is only present when this call actually inserted a
        // new row (fresh short code, fresh alias, or a reclaimed expired
        // alias). If this request matched an existing URL via dedup, the
        // service deliberately omits it — see url.service.js comments.
        if (record.delete_token) {
            response.deleteToken = record.delete_token;
        }

        res.status(201).json(response);
    } catch (err) {
        next(err);
    }
}

/**
 * GET /:shortCode
 */
export async function redirectToOriginalUrl(req, res, next) {
    try {
        const { shortCode } = req.params;
        const originalUrl = await urlService.resolveShortCode(shortCode);
        res.redirect(originalUrl);
    } catch (err) {
        next(err);
    }
}

/**
 * GET /api/urls/:shortCode/stats
 */
export async function getStats(req, res, next) {
    try {
        const { shortCode } = req.params;
        const record = await urlService.getUrlStats(shortCode);

        res.status(200).json({
            shortCode: record.short_code,
            originalUrl: record.original_url,
            clickCount: record.click_count,
            createdAt: record.created_at,
            expiresAt: record.expires_at,
        });
    } catch (err) {
        next(err);
    }
}

/**
 * DELETE /api/urls/:shortCode
 * Requires the delete token via header 'x-delete-token' (preferred)
 * or query param '?token=' as a fallback for quick manual testing.
 */
export async function deleteShortUrl(req, res, next) {
    try {
        const { shortCode } = req.params;
        const token = req.headers['x-delete-token'] || req.query.token;

        await urlService.deleteUrl(shortCode, token);

        res.status(204).send();
    } catch (err) {
        next(err);
    }
}