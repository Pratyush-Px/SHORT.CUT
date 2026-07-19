/**
 * Base class for errors we throw intentionally (as opposed to
 * unexpected bugs). Carries an HTTP status code so the error
 * handler middleware knows how to respond.
 */
export class AppError extends Error {
    constructor(message, statusCode = 500) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

export class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404);
    }
}

export class BadRequestError extends AppError {
    constructor(message = 'Invalid request') {
        super(message, 400);
    }
}

/**
 * Used when a custom alias is already taken by a live (non-expired) URL.
 */
export class ConflictError extends AppError {
    constructor(message = 'Resource already exists') {
        super(message, 409);
    }
}

/**
 * Used when a short URL existed but has expired.
 */
export class GoneError extends AppError {
    constructor(message = 'This resource has expired') {
        super(message, 410);
    }
}

/**
 * Used when a delete token is missing or doesn't match — the request
 * is well-formed and the resource exists, but the caller isn't
 * authorized to act on it.
 */
export class ForbiddenError extends AppError {
    constructor(message = 'You are not authorized to perform this action') {
        super(message, 403);
    }
}