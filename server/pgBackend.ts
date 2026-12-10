/**
 * Optional Postgres persistence for the account database.
 *
 * Render free web services have an ephemeral disk, so the JSON file is lost on every restart. When
 * DATABASE_URL is set (for example a free Neon Postgres), the whole database object is stored as ONE
 * jsonb row and written after every change. The in-memory shape is unchanged, so no other code moves.
 */
import pg from 'pg';
import type { DbShape } from './store';

export interface RemoteBackend {
  load(): Promise<Partial<DbShape> | null>;
  save(data: DbShape): Promise<void>;
  close(): Promise<void>;
}

const ROW_KEY = 'main';

export class PgBackend implements RemoteBackend {
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({
      connectionString,
      max: 2,
      connectionTimeoutMillis: 15000, // a sleeping Neon database needs a moment to wake
      idleTimeoutMillis: 10000,
    });
    // An idle-client error must never crash the process.
    this.pool.on('error', (err) => console.error('[pg] idle client error:', err.message));
  }

  async init(): Promise<void> {
    await this.pool.query(
      `CREATE TABLE IF NOT EXISTS maishaa_kv (
         key text PRIMARY KEY,
         value jsonb NOT NULL,
         updated_at timestamptz NOT NULL DEFAULT now()
       )`
    );
  }

  async load(): Promise<Partial<DbShape> | null> {
    const r = await this.pool.query('SELECT value FROM maishaa_kv WHERE key = $1', [ROW_KEY]);
    return r.rows[0]?.value ?? null;
  }

  async save(data: DbShape): Promise<void> {
    await this.pool.query(
      `INSERT INTO maishaa_kv (key, value, updated_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [ROW_KEY, JSON.stringify(data)]
    );
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
