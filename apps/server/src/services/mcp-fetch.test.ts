import { describe, expect, test } from "bun:test";
import { McpClientManager } from "./mcp-client-manager";
import { assertNotLinkLocal, fetchMcpRemote } from "./mcp-fetch";

describe("MCP remote fetch", () => {
  test("refuses link-local addresses, including the cloud metadata host", async () => {
    for (const host of [
      "169.254.169.254",
      "[fe80::1]",
      "::ffff:169.254.169.254",
    ]) {
      await expect(assertNotLinkLocal(host)).rejects.toThrow("link-local");
    }
  });

  test("refuses IPv4 metadata addresses written as IPv6", async () => {
    // A URL rewrites [::ffff:169.254.169.254] to its hex form.
    expect(new URL("http://[::ffff:169.254.169.254]/").hostname).toBe(
      "[::ffff:a9fe:a9fe]"
    );

    for (const host of [
      "[::ffff:a9fe:a9fe]",
      "::ffff:a9fe:a9fe",
      "[::ffff:0:a9fe:a9fe]",
      "[64:ff9b::a9fe:a9fe]",
      "[::a9fe:a9fe]",
      "[0:0:0:0:0:ffff:a9fe:a9fe]",
    ]) {
      await expect(assertNotLinkLocal(host)).rejects.toThrow("link-local");
    }
  });

  test("checks every redirect hop before following it", async () => {
    const server = Bun.serve({
      fetch: () =>
        new Response(null, {
          headers: { Location: "http://169.254.169.254/latest/meta-data/" },
          status: 302,
        }),
      hostname: "127.0.0.1",
      port: 0,
    });

    try {
      await expect(
        fetchMcpRemote(`http://127.0.0.1:${server.port}/mcp`)
      ).rejects.toThrow("link-local");
    } finally {
      server.stop(true);
    }
  });

  test("follows a safe redirect, dropping credentials across origins", async () => {
    let seen: string | null = "unset";

    const target = Bun.serve({
      fetch: (request) => {
        seen = request.headers.get("authorization");

        return new Response("ok");
      },
      hostname: "127.0.0.1",
      port: 0,
    });

    const origin = Bun.serve({
      fetch: () =>
        new Response(null, {
          headers: { Location: `http://localhost:${target.port}/next` },
          status: 307,
        }),
      hostname: "127.0.0.1",
      port: 0,
    });

    try {
      const response = await fetchMcpRemote(
        `http://127.0.0.1:${origin.port}/mcp`,
        {
          body: "{}",
          headers: { Authorization: "Bearer secret" },
          method: "POST",
        }
      );

      expect(await response.text()).toBe("ok");
      expect(seen).toBeNull();
    } finally {
      origin.stop(true);
      target.stop(true);
    }
  });

  test("keeps loopback and private hosts reachable", async () => {
    for (const host of ["127.0.0.1", "10.0.0.5", "192.168.1.20", "[::1]"]) {
      await expect(assertNotLinkLocal(host)).resolves.toBeUndefined();
    }
  });

  test("an HTTP MCP server on the metadata address is refused before any request", async () => {
    const manager = new McpClientManager();

    await expect(
      manager.ensureConnected(
        {
          cachedTools: [],
          config: { url: "http://169.254.169.254/mcp" },
          createdAt: "",
          enabled: true,
          id: "metadata",
          lastError: null,
          name: "metadata",
          status: "disconnected",
          transport: "http",
          updatedAt: "",
        },
        "org_1",
        "profile_1"
      )
    ).rejects.toThrow("link-local");

    await manager.disconnectAll();
  });
});
