import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// A pool manages multiple client connections for us,
// so we don't manually open/close a connection per query.
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

pool.on('connect', () => {
    console.log('✅ Postgres pool connected');
});

pool.on('error', (err) => {
    console.error('❌ Unexpected Postgres error:', err);
    process.exit(1);
});

export default pool;