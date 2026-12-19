import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isPrivateIp } from "@airin/core";

/** Redirects an MCP or OAuth endpoint may take; each hop is checked. */
const MAX_REDIRECTS = 5;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * The eight 16-bit groups of an IPv6 address, or null when it is not one.
 * Handles `::` and a dotted IPv4 tail (`::ffff:169.254.169.254`).
 */
export function ipv6Groups(address: string): number[] | null {
  if (isIP(address) !== 6) {
    return null;
  }

  let text = address.toLowerCase().split("%")[0] ?? "";
  const dotted = text.match(/(\d+\.\d+\.\d+\.\d+)$/)?.[1];

  if (dotted) {
    const [a = 0, b = 0, c = 0, d = 0] = dotted.split(".").map(Number);
    text = `${text.slice(0, -dotted.length)}${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`;
  }

  const [head = "", tail] = text.split("::");

  const parse = (part: string) =>
    part ? part.split(":").map((group) => Number.parseInt(group, 16)) : [];

  const start = parse(head);
  const end = tail === undefined ? [] : parse(tail);
  const zeros = 8 - start.length - end.length;

  return [...start, ...Array.from({ length: zeros }, () => 0), ...end];
}

/**
 * The IPv4 address an IPv6 address carries in its last 32 bits, when its
 * prefix routes it to IPv4: mapped (::ffff:0:0/96), the SIIT form
 * (::ffff:0:0:0/96), IPv4-compatible (::/96) and NAT64 (64:ff9b::/96).
 */
export function embeddedIpv4(groups: number[]): string | null {
  const prefix = groups.slice(0, 6).join(":");

  if (
    ![
      "0:0:0:0:0:65535",
      "0:0:0:0:65535:0",
      "0:0:0:0:0:0",
      "100:65435:0:0:0:0",
    ].includes(prefix)
  ) {
    return null;
  }

  const high = groups[6] ?? 0;
  const low = groups[7] ?? 0;

  return [
    Math.floor(high / 256),
    high % 256,
    Math.floor(low / 256),
    low % 256,
  ].join(".");
}

/**
 * 169.254.0.0/16 and fe80::/10 hold the cloud metadata endpoints, which no MCP
 * server lives on. Loopback and private ranges stay reachable: local MCP
 * servers and mesh addresses are normal setups.
 */
function isLinkLocal(address: string): boolean {
  if (isIP(address) === 4) {
    return address.startsWith("169.254.");
  }

  const groups = ipv6Groups(address);

  if (!groups) {
    return false;
  }

  const v4 = embeddedIpv4(groups);

  if (v4) {
    return v4.startsWith("169.254.");
  }

  // fe80::/10: the first group is fe80 to febf.
  const first = groups[0] ?? 0;

  return first >= 0xfe_80 && first <= 0xfe_bf;
}

export async function assertNotLinkLocal(hostname: string): Promise<void> {
  const bare = hostname.replace(/^\[|\]$/g, "");

  const addresses = isIP(bare)
    ? [bare]
    : (await lookup(bare, { all: true })).map((record) => record.address);

  if (addresses.some(isLinkLocal)) {
    throw new Error(
      `MCP server ${hostname} resolves to a link-local address, which is not allowed.`
    );
  }
}

/**
 * For servers an org admin adds: the URL must be http(s) and its host may
 * resolve only to public addresses. Loopback and private networks belong to
 * the install, not to a tenant, so they stay reachable for platform admins only.
 */
export async function assertPublicMcpUrl(rawUrl: string): Promise<void> {
  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("MCP server URL is not valid.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("MCP server URL must use http or https.");
  }

  const bare = url.hostname.replace(/^\[|\]$/g, "");

  const addresses = isIP(bare)
    ? [bare]
    : (await lookup(bare, { all: true })).map((record) => record.address);

  if (addresses.length === 0 || addresses.some(isPrivateIp)) {
    throw new Error(
      `MCP server ${url.hostname} must resolve to a public address.`
    );
  }
}

/**
 * `fetch` for MCP HTTP transports and OAuth discovery. Redirects are followed
 * here, one hop at a time, so a server cannot send the request on to the
 * metadata host after the first check passed.
 */
export async function fetchMcpRemote(
  input: string | URL | Request,
  init?: RequestInit
): Promise<Response> {
  const source = input instanceof Request ? input : null;
  let url = source ? source.url : String(input);
  let method = (init?.method ?? source?.method ?? "GET").toUpperCase();
  const headers = new Headers(init?.headers ?? source?.headers);
  const signal = init?.signal ?? source?.signal;

  // A stream body cannot be sent twice; read it once so a 307/308 hop can
  // repeat it. MCP and OAuth bodies are small JSON or form data.
  let body: RequestInit["body"] = init?.body ?? undefined;

  if (body instanceof ReadableStream) {
    body = await new Response(body).arrayBuffer();
  } else if (body === undefined && source?.body) {
    body = await source.arrayBuffer();
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertNotLinkLocal(new URL(url).hostname);

    const response = await fetch(url, {
      body,
      headers,
      method,
      redirect: "manual",
      signal,
    });

    const location = response.headers.get("location");

    if (
      !(REDIRECT_STATUSES.has(response.status) && location) ||
      init?.redirect === "manual"
    ) {
      return response;
    }

    if (init?.redirect === "error") {
      throw new TypeError("MCP server redirected the request.");
    }

    const next = new URL(location, url);

    // Like fetch: credentials do not follow a redirect to another origin.
    if (next.origin !== new URL(url).origin) {
      headers.delete("authorization");
      headers.delete("cookie");
      headers.delete("proxy-authorization");
    }

    // 303, and 301/302 after a POST, continue as a GET without a body, as
    // browsers and fetch do.
    if (
      response.status === 303 ||
      ((response.status === 301 || response.status === 302) &&
        method === "POST")
    ) {
      method = "GET";
      body = undefined;
      headers.delete("content-type");
      headers.delete("content-length");
    }

    url = next.href;
  }

  throw new TypeError("MCP server redirected too many times.");
}
