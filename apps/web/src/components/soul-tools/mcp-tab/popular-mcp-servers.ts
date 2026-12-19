import type { MessageKey } from "@/lib/i18n";

/**
 * Apps offered as one-click presets. They connect through Composio when it
 * can. An app with a `url` falls back to its own MCP sign-in when Composio
 * cannot connect it. Each `toolkit` must have Composio-managed sign-in.
 *
 * Not offered: Canva. Its MCP server refuses an OAuth redirect to any host it
 * has not allowlisted, Composio's `canva_mcp` has no managed sign-in, and the
 * `canva` toolkit can only create blank designs.
 * Logos are single-path SVGs.
 */
export const POPULAR_SERVERS = [
  {
    description: "soul.mcp.popular.notion" satisfies MessageKey,
    name: "Notion",
    path: "M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z",
    toolkit: "notion",
    url: "https://mcp.notion.com/mcp",
    viewBox: "0 0 24 24",
  },
  {
    description: "soul.mcp.popular.higgsfield" satisfies MessageKey,
    name: "Higgsfield",
    path: "M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2zm0 3.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM8 10.5h8v1.75H8V10.5zm1.25 3.25h5.5V15.5h-5.5v-1.75z",
    url: "https://mcp.higgsfield.ai/mcp",
    viewBox: "0 0 24 24",
  },
  {
    description: "soul.mcp.popular.supabase" satisfies MessageKey,
    name: "Supabase",
    path: "M11.9 1.036c-.015-.986-1.26-1.41-1.874-.637L.764 12.05C-.33 13.427.65 15.455 2.409 15.455h9.579l.113 7.51c.014.985 1.259 1.408 1.873.636l9.262-11.653c1.093-1.375.113-3.403-1.645-3.403h-9.642z",
    url: "https://mcp.supabase.com/mcp",
    viewBox: "0 0 24 24",
  },
  {
    description: "soul.mcp.popular.n8n" satisfies MessageKey,
    name: "n8n",
    path: "M4 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm16-5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5.5 11.25h4.2l3.3-4.5H18v1.5h-4.24l-3.3 4.5H5.5zm5.5 1.5 2.5 4.5H18v-1.5h-3.62L11.9 12.75z",
    // Every n8n instance has its own address: the user fills in the URL and
    // the access token from the instance's MCP settings.
    selfHosted: true,
    viewBox: "0 0 24 24",
  },
] as const;

/**
 * Presets Composio can connect, or that have their own MCP sign-in, that the
 * org has not registered as an MCP server yet, matched by name.
 */
export function unregisteredPopularServers(
  registered: readonly { name: string }[] = [],
  composioToolkits: readonly { slug: string }[] = []
) {
  const names = new Set(registered.map((item) => item.name.toLowerCase()));
  const slugs = new Set(composioToolkits.map((item) => item.slug));

  return POPULAR_SERVERS.filter(
    (item) =>
      (("toolkit" in item && slugs.has(item.toolkit)) ||
        "url" in item ||
        "selfHosted" in item) &&
      !names.has(item.name.toLowerCase())
  );
}
