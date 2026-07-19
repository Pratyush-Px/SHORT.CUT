import { Router } from 'express';
import {
    createShortUrl,
    redirectToOriginalUrl,
    getStats,
    deleteShortUrl,
} from '../controllers/url.controller.js';
import { createUrlLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

router.post('/api/urls', createUrlLimiter, createShortUrl);
router.get('/api/urls/:shortCode/stats', getStats);
router.delete('/api/urls/:shortCode', deleteShortUrl);

// Catch-all — must stay LAST. Any single path segment not matched
// above is treated as a short code lookup.
router.get('/:shortCode', redirectToOriginalUrl);

export default router;