/**
 * Centralized error handler — every controller calls next(err),
 * and it all lands here. Keeps error-response formatting consistent
 * across the whole app instead of repeating res.status().json() everywhere.
 *
 * Must have 4 params (err, req, res, next) — that's how Express
 * recognizes this as an error-handling middleware, not a regular one.
 */
export function errorHandler(err, req, res, next) {
    const statusCode = err.statusCode || 500;
    const message = err.isOperational ? err.message : 'Something went wrong';

    if (!err.isOperational) {
        // Unexpected errors (bugs, DB connection drops, etc.) — log the
        // full details for debugging, but never leak them to the client.
        console.error('Unexpected error:', err);
    }

    res.status(statusCode).json({
        error: message,
    });
}