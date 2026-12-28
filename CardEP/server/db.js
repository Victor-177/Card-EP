const path = require('path');
const dotenv = require('dotenv');
const { Pool } = require('pg');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const ssl = process.env.PGSSLMODE === 'require'
    ? { rejectUnauthorized: false }
    : false;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:5432/cardep',
    ssl,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS) || 30000,
    query_timeout: Number(process.env.PG_QUERY_TIMEOUT_MS) || 30000
});

pool.on('error', (error) => {
    console.error('Unexpected PostgreSQL error:', error);
});

async function transaction(callback) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    pool,
    query: (text, params) => pool.query(text, params),
    transaction
};
