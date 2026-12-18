import { LAUNDRY_SUMMIT_WAITLIST } from "@airin/db";
import { z } from "@hono/zod-openapi";
import type { ServerOptions } from "../context";
import { requirePlatformAdminFromContext } from "../org-guards";
import { errorResponse, json, readJson } from "../shared";
import type { HonoApp } from "../types";

const emailSchema = z.string().trim().toLowerCase().max(254).email();

const whatsappSchema = z
  .string()
  .trim()
  .max(32)
  .transform((number) => number.replace(/[ ()-]/g, ""))
  .pipe(z.string().regex(/^\+?[0-9]{8,15}$/));

const waitlistEntrySchema = z
  .object({
    businessName: z.string().trim().min(1).max(150),
    businessType: z.string().trim().min(1).max(100),
    contactName: z.string().trim().min(1).max(120),
    email: emailSchema,
    whatsapp: whatsappSchema,
  })
  .strict();

const waitlistQuerySchema = z.object({
  before: z.coerce.number().int().positive().optional(),
  // Omitted: the main waitlist. Otherwise one of the event waitlists.
  waitlist: z.enum([LAUNDRY_SUMMIT_WAITLIST]).optional(),
});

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

const laundryInnovationSummitWaitlistSchema = z
  .object({
    businessName: z.string().trim().min(1).max(150),
    email: emailSchema,
    name: z.string().trim().min(1).max(120),
    whatsapp: whatsappSchema,
  })
  .strict();

export function registerDemoWaitlistRoutes(
  app: HonoApp,
  options: ServerOptions
): void {
  app.post("/v1/public/waitlist", async (c) => {
    const { databaseAdapter } = options;

    if (!databaseAdapter) {
      return errorResponse("Service unavailable", 503);
    }

    const entry = await readJson(c.req.raw, waitlistEntrySchema, 4096);
    await databaseAdapter.createWaitlistEntry(entry, new Date().toISOString());

    return c.json({ ok: true }, 202);
  });

  app.post("/v1/public/waitlist/laundry-innovation-summit", async (c) => {
    const { databaseAdapter } = options;

    if (!databaseAdapter) {
      return errorResponse("Service unavailable", 503);
    }

    const body = await readJson(
      c.req.raw,
      laundryInnovationSummitWaitlistSchema
    );

    // A repeat signup keeps the first entry and gets the same answer, so the
    // response does not tell whether the address is already listed.
    await databaseAdapter.createEventWaitlistEntry(
      { ...body, waitlist: LAUNDRY_SUMMIT_WAITLIST },
      new Date().toISOString()
    );

    return json({ ok: true as const });
  });
}
