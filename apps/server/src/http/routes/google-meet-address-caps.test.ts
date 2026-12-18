import { afterEach, describe, expect, test } from "bun:test";
import type { ServerWebSocket } from "bun";
import type { CaptureSocketData } from "../../services/google-meet/service";
import { setupTestConfigDir } from "../../test-config-dir";
import { base, cleanups, setup } from "./google-meet-extension-setup";

setupTestConfigDir("airin-meet-address-caps-test-");

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
});

/** What Bun hands the app: the caller's address, and an upgrade that succeeds. */
const serverFor = (address: string) => ({
  server: {
    requestIP: () => ({ address }),
    upgrade: () => true,
  },
});

describe("Meet per-address caps", () => {
  test("one address holds at most three pending pairings", async () => {
    const { app } = await setup();

    const pairFrom = (address: string) =>
      app.fetch(
        new Request(`${base}/v1/meet/extension/pair`, { method: "POST" }),
        serverFor(address)
      );

    for (let index = 0; index < 3; index++) {
      expect((await pairFrom("203.0.113.9")).status).toBe(200);
    }

    expect((await pairFrom("203.0.113.9")).status).toBe(429);
    // Another address is not affected.
    expect((await pairFrom("198.51.100.7")).status).toBe(200);
  });

  test("one address holds at most two unauthenticated capture sockets", async () => {
    const { app, googleMeetService } = await setup();

    const upgradeFrom = (address: string) =>
      app.fetch(new Request(`${base}/v1/meet/capture`), serverFor(address));

    // Two sockets from one address are open and have not authenticated yet.
    for (let index = 0; index < 2; index++) {
      expect((await upgradeFrom("203.0.113.9")).status).toBe(200);

      // The setup's cleanup closes the service, which closes these sockets.
      const socket: Pick<
        ServerWebSocket<CaptureSocketData>,
        "close" | "data" | "send"
      > = {
        close: () => undefined,
        data: { address: "203.0.113.9" },
        send: () => 0,
      };

      // SAFETY: open() and close() use only `data`, `close` and `send`.
      googleMeetService.captureSocket.open?.(
        socket as ServerWebSocket<CaptureSocketData>
      );
    }

    expect((await upgradeFrom("203.0.113.9")).status).toBe(429);
    expect((await upgradeFrom("198.51.100.7")).status).toBe(200);
  });
});
