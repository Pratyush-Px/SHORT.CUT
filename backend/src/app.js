import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import urlRoutes from './routes/url.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

// Basic security headers (sensible defaults for an API).
app.use(helmet());

// In production, only allow requests from your real frontend domain.
// FRONTEND_URL is set as an env var on Render; falls back to allowing
// everything in local dev if it's not set.
const corsOptions = process.env.FRONTEND_URL
    ? { origin: process.env.FRONTEND_URL }
    : {}; // no restriction — local dev only

app.use(cors(corsOptions));
app.use(express.json());

app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

app.use(urlRoutes);

app.use(errorHandler);

export default app;