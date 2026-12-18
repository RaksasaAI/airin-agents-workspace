import type { Database } from "bun:sqlite";

/** Waitlist name of the Laundry Innovation Summit signup page. */
export const LAUNDRY_SUMMIT_WAITLIST = "laundry-innovation-summit";

const LAUNDRY_SUMMIT_AUDIT_ACTION = "demo.waitlist.laundry_innovation_summit";

/**
 * Event waitlists keep one row per (waitlist, email). Earlier builds wrote
 * every Laundry Innovation Summit signup as an audit event instead; those are
 * copied in once, the earliest signup per address winning. The audit events
 * themselves stay.
 */
export function migrateEventWaitlistEntriesTable(database: Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS event_waitlist_entries (
      id INTEGER PRIMARY KEY,
      waitlist TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      business_name TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (waitlist, email)
    )
  `);

  database
    .query(
      `
      INSERT OR IGNORE INTO event_waitlist_entries (
        waitlist, email, name, business_name, whatsapp, created_at
      )
      SELECT ?, email, name, business_name, whatsapp, created_at
      FROM (
        SELECT
          lower(trim(json_extract(metadata, '$.email'))) AS email,
          substr(trim(json_extract(metadata, '$.name')), 1, 120) AS name,
          substr(trim(json_extract(metadata, '$.businessName')), 1, 150)
            AS business_name,
          substr(trim(json_extract(metadata, '$.whatsapp')), 1, 32) AS whatsapp,
          created_at
        FROM audit_events
        WHERE action = ? AND json_valid(metadata)
        ORDER BY created_at ASC, id ASC
      )
      WHERE email IS NOT NULL AND name IS NOT NULL
        AND business_name IS NOT NULL AND whatsapp IS NOT NULL
      `
    )
    .run(LAUNDRY_SUMMIT_WAITLIST, LAUNDRY_SUMMIT_AUDIT_ACTION);
}
