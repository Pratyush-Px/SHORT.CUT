import express from 'express';
import cors from 'cors';
import urlRoutes from './routes/url.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

// Parses incoming JSON request bodies into req.body
app.use(express.json());
app.use(cors());
// Simple request logger — handy while developing, remove or replace
// with something like morgan if this grows into a real production app.
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

app.use(urlRoutes);

// Must be registered LAST — Express only treats a 4-arg middleware
// as an error handler, and it only catches errors from routes
// registered before it.
app.use(errorHandler);

export default app;