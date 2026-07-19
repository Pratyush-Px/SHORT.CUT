import { customAlphabet, nanoid } from 'nanoid';

// Base62 alphabet: 0-9, a-z, A-Z — URL-safe, no special characters
// to worry about escaping in links.
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

// 7 characters gives us 62^7 (~3.5 trillion) possible codes.
const generateCode = customAlphabet(alphabet, 7);

/**
 * Generates a random short code, e.g. "aZ3kP9x"
 */
export function generateShortCode() {
    return generateCode();
}

/**
 * Generates a random delete token — a secret only the creator of a
 * short URL receives, required to delete it later. Uses nanoid's
 * default settings (21 chars, larger URL-safe alphabet), which gives
 * far more entropy than a short code needs to — this is a security
 * credential, not a link users read or type.
 */
export function generateDeleteToken() {
    return nanoid();
}