import pool from '../config/db.js';

/**
 * Insert a new short URL record, including its delete token.
 * Every call creates an independent row — see url.service.js for why
 * we don't dedupe on original_url (ownership: one link, one owner,
 * one delete token).
 */
export async function createUrl(shortCode, originalUrl, expiresAt = null, deleteToken = null) {
  const query = `
    INSERT INTO urls (short_code, original_url, expires_at, delete_token)
    VALUES ($1, $2, $3, $4)
    RETURNING id, short_code, original_url, click_count, created_at, expires_at, delete_token;
  `;
  const { rows } = await pool.query(query, [shortCode, originalUrl, expiresAt, deleteToken]);
  return rows[0];
}

/**
 * Fetch a URL record by its short code. Includes delete_token because
 * the service layer needs it internally to verify delete requests —
 * controllers are responsible for never including it in a JSON response
 * except right after creation.
 */
export async function findByShortCode(shortCode) {
  const query = `
    SELECT id, short_code, original_url, click_count, created_at, expires_at, delete_token
    FROM urls
    WHERE short_code = $1;
  `;
  const { rows } = await pool.query(query, [shortCode]);
  return rows[0];
}

/**
 * Atomically increment click_count and return the updated row.
 */
export async function incrementClickCount(shortCode) {
  const query = `
    UPDATE urls
    SET click_count = click_count + 1
    WHERE short_code = $1
    RETURNING click_count;
  `;
  const { rows } = await pool.query(query, [shortCode]);
  return rows[0];
}

/**
 * Deletes a URL record by short code. Token verification happens in
 * the service layer BEFORE this is called.
 */
export async function deleteByShortCode(shortCode) {
  const query = `
    DELETE FROM urls
    WHERE short_code = $1
    RETURNING short_code;
  `;
  const { rows } = await pool.query(query, [shortCode]);
  return rows[0];
}

/**
 * Deletes ALL expired rows in one query. Used by the scheduled
 * cleanup job, not by normal request handling.
 */
export async function deleteExpiredUrls() {
  const query = `
    DELETE FROM urls
    WHERE expires_at IS NOT NULL AND expires_at <= NOW()
    RETURNING short_code;
  `;
  const { rows } = await pool.query(query);
  return rows;
}