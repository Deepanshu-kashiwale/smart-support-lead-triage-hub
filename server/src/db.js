import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Set it in server/.env.");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false }
});

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS inquiries (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(254) NOT NULL,
      phone VARCHAR(40) NOT NULL,
      message TEXT NOT NULL,
      category VARCHAR(40) NOT NULL DEFAULT 'Needs Manual Review',
      urgency VARCHAR(10) NOT NULL DEFAULT 'Medium',
      summary TEXT NOT NULL DEFAULT '',
      suggested_reply TEXT NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'New',
      ai_fallback BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT valid_status CHECK (status IN ('New', 'Reviewed', 'Resolved')),
      CONSTRAINT valid_urgency CHECK (urgency IN ('Low', 'Medium', 'High'))
    )
  `);
}
