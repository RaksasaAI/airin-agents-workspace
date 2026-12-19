import { LAUNDRY_SUMMIT_WAITLIST } from "@airin/db";
import { z } from "@hono/zod-openapi";
import type { ServerOptions } from "../context";
import { requirePlatformAdminFromContext } from "../org-guards";
import { errorResponse } from "../shared";
import type { HonoApp } from "../types";

const waitlistQuerySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
  // Omitted: the main waitlist. Otherwise one of the event waitlists.
  waitlist: z.enum([LAUNDRY_SUMMIT_WAITLIST]).optional(),
});

// The public signup forms are closed: these routes only show entries collected
// before then. Nothing on the server accepts a new waitlist entry.
export function registerPlatformWaitlistRoutes(
  app: HonoApp,
  options: ServerOptions
): void {
  app.get("/v1/platform/waitlist", async (c) => {
    requirePlatformAdminFromContext(c);
    const { databaseAdapter } = options;

    if (!databaseAdapter) {
      return errorResponse("Service unavailable", 503);
    }

    const query = waitlistQuerySchema.safeParse(c.req.query());

    if (!query.success) {
      return errorResponse("Invalid waitlist query", 400);
    }

    const pageSize = 50;

    const before = query.data.before ?? null;

    const rows = query.data.waitlist
      ? await databaseAdapter.listEventWaitlistEntries(
          query.data.waitlist,
          before,
          pageSize + 1
        )
      : await databaseAdapter.listWaitlistEntries(before, pageSize + 1);

    const entries = rows.slice(0, pageSize);

    c.header("Cache-Control", "no-store");

    return c.json({
      entries,
      nextCursor: rows.length > pageSize ? (entries.at(-1)?.id ?? null) : null,
    });
  });
}
