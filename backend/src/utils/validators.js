// Reserved path segments that would collide with real routes if allowed
// as a custom alias (e.g. someone requesting alias "api" would be
// confusing, even though it wouldn't actually break routing since our
// API lives under /api/urls, not /api directly — better to just block it).
const RESERVED_ALIASES = new Set(['api', 'health']);

// Alias rules: 3-30 chars, letters/numbers/hyphen/underscore only.
// Deliberately no slashes, dots, or spaces — this becomes part of a URL path.
const ALIAS_PATTERN = /^[a-zA-Z0-9_-]{3,30}$/;

export function isValidUrl(value) {
    try {
        new URL(value);
        return true;
    } catch {
        return false;
    }
}

export function isValidAlias(alias) {
    if (typeof alias !== 'string') return false;
    if (RESERVED_ALIASES.has(alias.toLowerCase())) return false;
    return ALIAS_PATTERN.test(alias);
}

/**
 * Validates and converts `expiresInDays` (a number from the request body)
 * into a Date, or returns null if no expiration was requested.
 * Throws nothing — validation happens in the service so it can use
 * the right error type with a clear message.
 */
export function parseExpiresInDays(expiresInDays) {
    if (expiresInDays === undefined || expiresInDays === null) return null;

    const days = Number(expiresInDays);
    if (!Number.isFinite(days) || days <= 0) {
        throw new Error('expiresInDays must be a positive number');
    }

    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}