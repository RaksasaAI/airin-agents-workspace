import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import {
  LAUNDRY_SUMMIT_WAITLIST,
  migrateEventWaitlistEntriesTable,
} from "./migrate-event-waitlist";

test("copies old summit signups once, the earliest per address winning", () => {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE audit_events (
      id TEXT PRIMARY KEY, action TEXT NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
    )
  `);

  const insert = db.prepare(
    "INSERT INTO audit_events (id, action, metadata, created_at) VALUES (?, ?, ?, ?)"
  );

  const signup = (email: string, name: string) =>
    JSON.stringify({
      businessName: "North Laundry",
      email,
      name,
      whatsapp: "+628123456789",
    });

  const action = "demo.waitlist.laundry_innovation_summit";
  insert.run("a1", action, signup("Ari@Example.com", "Ari"), "2026-11-01");
  insert.run("a2", action, signup("ari@example.com", "Later"), "2026-11-02");
  insert.run("a3", "other.action", signup("x@example.com", "X"), "2026-11-03");

  migrateEventWaitlistEntriesTable(db);
  // Re-running the migration adds nothing.
  migrateEventWaitlistEntriesTable(db);

  expect(
    db.query("SELECT waitlist, email, name FROM event_waitlist_entries").all()
  ).toEqual([
    {
      email: "ari@example.com",
      name: "Ari",
      waitlist: LAUNDRY_SUMMIT_WAITLIST,
    },
  ]);
});
