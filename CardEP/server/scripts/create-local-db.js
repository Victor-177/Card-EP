const path = require('path');
const dotenv = require('dotenv');
const { Client } = require('pg');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

function quoteIdentifier(value) {
    return `"${String(value).replace(/"/g, '""')}"`;
}

async function main() {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is missing. Create .env before preparing the database.');
    }

    let targetUrl;
    try {
        targetUrl = new URL(process.env.DATABASE_URL);
    } catch {
        throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL.');
    }

    if (!['postgres:', 'postgresql:'].includes(targetUrl.protocol)) {
        throw new Error('DATABASE_URL must use the postgres:// or postgresql:// protocol.');
    }

    const targetDatabase = decodeURIComponent(targetUrl.pathname.replace(/^\//, ''));
    if (!targetDatabase) {
        throw new Error('DATABASE_URL must contain a database name.');
    }

    const maintenanceDatabase = process.env.PG_MAINTENANCE_DB || 'postgres';
    if (targetDatabase === maintenanceDatabase) {
        console.log(`Database "${targetDatabase}" already exists.`);
        return;
    }

    const maintenanceUrl = new URL(targetUrl.toString());
    maintenanceUrl.pathname = `/${encodeURIComponent(maintenanceDatabase)}`;
    const ssl = process.env.PGSSLMODE === 'require'
        ? { rejectUnauthorized: false }
        : false;
    const client = new Client({
        connectionString: maintenanceUrl.toString(),
        ssl,
        connectionTimeoutMillis: Number(process.env.PG_CONNECTION_TIMEOUT_MS) || 30000
    });

    try {
        await client.connect();
        const { rows } = await client.query(
            'SELECT 1 FROM pg_database WHERE datname = $1',
            [targetDatabase]
        );

        if (rows.length > 0) {
            console.log(`Database "${targetDatabase}" already exists.`);
            return;
        }

        await client.query(`CREATE DATABASE ${quoteIdentifier(targetDatabase)}`);
        console.log(`Database "${targetDatabase}" created.`);
    } catch (error) {
        if (error.code === '42501') {
            throw new Error(
                `PostgreSQL user "${decodeURIComponent(targetUrl.username)}" cannot create databases. `
                + 'Use the postgres administrator account or create the database in pgAdmin.'
            );
        }

        if (error.code === '28P01') {
            throw new Error('PostgreSQL rejected the password. Check DATABASE_URL in .env.');
        }

        throw error;
    } finally {
        await client.end().catch(() => {});
    }
}

main().catch((error) => {
    console.error(`Local database preparation failed: ${error.message}`);
    process.exitCode = 1;
});
