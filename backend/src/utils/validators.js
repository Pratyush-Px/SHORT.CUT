// Reserved path segments that would collide with real routes if allowed
// as a custom alias (e.g. someone requesting alias "api" would be
// confusing, even though it wouldn't actually break routing since our
// API lives under /api/urls, not /api directly — better to just block it).
const RESERVED_ALIASES = new Set(['api', 'health']);

// Alias rules: 3-30 chars, letters/numbers/hyphen/underscore only.
// Deliberately no slashes, dots, or spaces — this becomes part of a URL path.
const ALIAS_PATTERN = /^[a-zA-Z0-9_-]{3,30}$/;

export function isValidUrl(value) {
    // Must be a non-empty string
    if (typeof value !== 'string' || !value.trim()) return false;

    let parsed;
    try {
        parsed = new URL(value);
    } catch {
        return false;
    }

    // Only accept standard web protocols — rejects ftp://, mailto:, htp://, etc.
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return false;
    }

    const hostname = parsed.hostname;

    // Hostname must exist and not be empty
    if (!hostname) return false;

    // IPv6 literals are allowed (browser already validates them)
    if (hostname.startsWith('[') && hostname.endsWith(']')) return true;

    // Strip trailing dot (FQDN notation is valid)
    const host = hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;

    // Split into labels and validate each
    const labels = host.split('.');

    // Must have at least two labels (i.e. something + TLD) — rejects bare
    // words like "abc", "localhost" etc.
    if (labels.length < 2) return false;

    // Each label must be non-empty and contain only valid hostname characters.
    // This rejects leading/trailing dots, consecutive dots, and labels with
    // invalid chars (spaces, underscores at domain level, etc.).
    const LABEL_RE = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
    for (const label of labels) {
        if (!label) return false;           // empty label → consecutive dots
        if (!LABEL_RE.test(label)) return false;
    }

    // The TLD (last label) must be at least 2 alpha characters.
    // This rejects numeric-only TLDs and single-char TLDs while still
    // allowing internationalised TLDs that the browser has already
    // converted to punycode (they start with "xn--" and end in real letters).
    const tld = labels[labels.length - 1];
    if (!/^[a-zA-Z]{2,}$/.test(tld)) return false;

    return true;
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