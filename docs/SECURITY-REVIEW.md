# Security review fixes (2026-12)

Fixes for the AppSec review of 2026-12-17 (the PDF report is internal). Each
finding has its own commit with a test that fails without the fix.

## Fixed

| ID | Finding | Fix | Commit |
|---|---|---|---|
| C-01 | A member reached Super Airin (host shell, admin tools) and private agents through `send_to_bot` | Targets are filtered by chat access; Super Airin tools check the caller | `23adacaa` |
| H-01, H-02 | Stored XSS through artifacts served inline (`.xml`, `.svg`, `.js`) on the app origin | Only passive types are served inline; HTML keeps its sandbox CSP | `070428b5` |
| H-03 | Accepting an invite signed in an account that has MFA | Returns `signInRequired`; the user signs in with MFA | `29aaaca2` |
| M-01 | Regression cases read chats of another org | The source chat must belong to the active org | `e0252d6e` |
| M-02 | Members automated another member's private agent | Automations need chat access to the agent | `548f38ba` |
| M-03 | Members changed any agent's ACP settings | Read needs profile access; write needs a manager or org admin | `b9bd139e` |
| M-04 | Members applied skill suggestions and listed other chats' proposals | Apply needs a manager; a chat list needs access to that chat | `a15237a2` |
| M-05 | ZIP bombs: sizes in the archive were trusted | `unzipWithinLimits` counts the bytes it really inflates | `3d556d11` |
| M-06 | A hijacked session replaced TOTP or added a passkey | Changing a second factor needs a current code | `c8d66028` |
| M-07 | An email change took effect without proving ownership of the new address | The new address gets a single-use link (1 hour); the change applies on confirm, which also signs out every session. Without working email the change is refused | `9a54acd7` |
| M-08 | Org admins added existing accounts of other orgs directly | An existing account must be invited | `9520c6af` |
| M-09, L-01 | Proposal review and invite acceptance were check-then-set | Both are claimed in the database first, released on failure | `97fc511b` |
| M-10 | Signed webhook bodies could be replayed under a new delivery id | The body hash is claimed too | `8401345d` |
| M-11 | Skill review hashed only `.py/.js/.ts` | Every runnable file needs review (code types, `#!`, execute bit, `.pyc`, `package.json`); the Python runner ignores `__pycache__` | `e325dbd5`, `f268cfec` |
| M-12 | A member's pack import attached the org's MCP servers | Only a platform admin's import attaches MCP servers | `d1261464` |
| L-02 | MFA re-auth routes used the general rate limit, and nothing counted wrong codes per account | Re-auth uses the auth budget (IPv6 per /64). Wrong TOTP and backup codes are counted per account: the fifth in 15 minutes locks for a minute, each further one doubles it up to an hour (429 + `Retry-After`), counted atomically | `08717f92`, `4c4351f6`, `efa48962` |
| L-03 | Setup restore checked "no admin yet" only before the upload | Checked again after the upload and before the data moves | `06998f3b` |
| L-04 | Public waitlist wrote audit rows with no strict limit and no dedup | Uses the auth budget; the summit waitlist has its own table, one entry per email, a repeat gets the same answer | `08717f92`, `f6e82ec5` |
| L-05 | Google Meet pairing and capture pools were global | Per client address (the rate limiter's, proxy-aware): 3 pending pairings, 2 unauthenticated capture sockets | `6664a160` |
| L-06 | MCP SSRF guard: hex IPv4-in-IPv6 and redirects | All IPv4-in-IPv6 forms are read; each redirect hop is checked | `493efed7` |
| L-07 | WhatsApp re-deliveries started duplicate turns | Repeated message ids are dropped | `d30b5a9d` |
| L-08 | Any member changed the install-wide language | Platform admin only; members change their browser language | `89b05051` |
| L-09 | Web-push subscriptions had no limit | Ten newest browsers per user | `492cd3f7` |
| L-10 | The Composio callback query could swap the connected account | The id from the link wins; a different one gets 400 | `d6dd75a3` |
| L-11 | Org admins could lift the platform's LLM quota | Quota fields need a platform admin | `435f28bd` |

## Second review (2026-12-19)

A code review of `main` after the per-org MCP change. Each fix has a test that
fails without it.

| ID | Finding | Fix |
|---|---|---|
| R2-H1 | A WhatsApp, Telegram, Discord, Slack or Teams sender ran with the local account's admin rights, so `write_file` could replace an org custom tool's code, which then ran as the server user | Messaging channel chats get member rights and no platform admin, whatever account owns them (`SessionRuntime`) |
| R2-H2 | An org admin's MCP server reached loopback and private hosts through redirects, DNS rebinding or OAuth endpoints, and the error body came back in `lastError`. Startup and the OAuth callback connected org servers without the check | Every request for an org-owned server (MCP, redirects, OAuth discovery and token calls, tests) resolves the host, refuses non-public addresses and connects to the checked address. The owner org of the server decides, not the caller |
| R2-M1 | With `AIRIN_SECRETS_KEY` set, the MCP secret store dropped the org filter, so an org admin listed every org's servers | The wrapper passes the org through |
| R2-M2 | The Airin Library catalog and Design (Higgsfield) took the first matching MCP server of any org; an org admin's server named `tapinall` could point every org's catalog at its own host | The catalog uses install-wide servers only. Design uses the active org's own Higgsfield server, else an install-wide one. Org HTTP servers cannot carry `env` |
| R2-M3 | A browser session opened a `cli` chat, whose bash skips the remote sandbox and `AIRIN_TENANT_BASH=0` | Only the local CLI (local token) may open a `cli` chat; others get 403 |
| R2-M4 | `AIRIN_TENANT_BASH=0` stopped bash but not org custom tools or org skill code, which run as the server user too; messaging chats could use host bash and the skill Python runner | `AIRIN_TENANT_BASH=0` also refuses org custom tools and non-global skill code. Messaging chats get bash only in the remote sandbox, and no skill Python runner |
| R2-L1 | Password change and email change (both check the current password) used the general rate limit | Both use the auth budget |
| R2-L2 | The service worker could store `/artifact-frame` as the offline app shell | It passes `/artifact-frame`, `/readyz` and `/metrics` through, like the server's API paths |

Still by design: with host bash (the default backend), an org admin who
assigns bash or writes custom tools runs code as the server user. Installs
where org admins are not the operator set `AIRIN_BASH_BACKEND=remote` or
`AIRIN_TENANT_BASH=0`.

## Follow-up (2026-12-19)

| ID | Item | Change |
|---|---|---|
| F-04 | Org admins of the hosted install can be anyone, so host bash made every org admin equal to the operator | `AIRIN_TENANT_BASH=0` in the staging and production manifests (ahead of Vault, so a Vault key cannot turn it back on) and as the Compose default. Bash, org custom tools and org or profile skill code are refused; built-in and server-wide skills still run |
| F-09 | The public waitlists had no CAPTCHA | The public signup is closed: `POST /v1/public/waitlist` and `/v1/public/waitlist/laundry-innovation-summit` are gone (401 like any unknown route), and the landing and summit pages have no form or waitlist button. Platform admins still list earlier entries |
| F-13 | Every Kubernetes probe called `/health`, which answers without the database | Readiness calls `/readyz` (database check, 503 on failure); liveness calls `/healthz` |
| Deps | `tar` 7.5.22 inside `pacote` | Checked again: the server calls only `pacote.manifest` and `pacote.tarball.stream` and parses the bytes with `tar` 8.1.8 in strict mode, so pacote's tar never runs. Still deferred (see below) |

## Dependencies

Checked against OSV.dev on 2026-12-18.

- `tar` 7.5.22 to 8.1.8 (23 advisories, fixed in 8.0.2). The org release
  cooldown pins 8.1.8. `readNpmPackage` moved to the tar 8 pull parser. Commit
  `7555d859`.
- Overrides within the same major: `vite` 8.3.7, `cross-spawn` 7.1.1, `ws`
  8.23.0, `react-router` 7.18.5, `dompurify` 3.5.0, `@hono/node-server` 2.1.6,
  and in the runtime image `hono` 4.13.17. Commit `bb48209e`.
- Second round, exact-pinned overrides checked against each parent's use of
  the API: `semver` 7.8.6 (root and runtime image; Bun overrides by name, so
  the 5/6 copies under `@babel/core` and `tiny-async-pool` move too),
  `protobufjs` 7.6.6, `css-what` 8.1.0, and the `glob` 13.0.7 lockfile entry.
  `bun audit`: root 37 to 28 (22 high, 13 to 5 moderate, 2 to 1 low); runtime
  image lockfile clean. What is left is under "Deferred".

## Behavior changes for operators and users

- Members can no longer change an agent's ACP settings, apply skill
  suggestions or change the install-wide language.
- An org admin invites an existing account; adding it directly gets 409.
- Accepting an invite on an account with MFA returns `signInRequired: true`
  and no session.
- Adding TOTP when one exists is refused; adding a passkey or a new TOTP on an
  account with a second factor needs a current code.
- Only passive types (raster images, audio, video, PDF, JSON, plain text,
  Markdown, CSV) are served inline from the app origin. HTML stays in its
  sandbox; SVG, XML and scripts are downloads.
- A webhook body that was already processed does not start a run again, even
  under a new delivery id.
- With skill write approval on, shell scripts, executables, `.pyc` files and
  `package.json` in a skill also need an admin review.
- A member's profile pack import attaches no MCP servers.
- Monthly LLM quota fields on `PATCH /v1/orgs/:orgId` need a platform admin.
- Changing your email sends a confirmation link to the new address; the
  email changes only after the link is opened and confirmed, and every
  session is signed out. Without SMTP the change is refused (503).
- Five wrong second-factor codes in 15 minutes lock that account's MFA for a
  minute (doubling up to an hour), whatever address they come from.
- The public waitlists are closed. Platform admins list entries collected
  before with `GET /v1/platform/waitlist` (add
  `?waitlist=laundry-innovation-summit` for the summit list).
- Hosted installs (Kubernetes manifests, Compose default) run with
  `AIRIN_TENANT_BASH=0`: agents get no bash tool, org custom tools and org or
  profile skill code are refused with a message that names the setting.
- One address may hold 3 pending Meet pairings and 2 pending capture sockets.
- Tests no longer write to `~/.airin`: `bunfig.toml` preloads
  `scripts/test-preload.ts`, which gives every run its own temporary
  `AIRIN_CONFIG_DIR`.
- Chats from WhatsApp, Telegram, Discord, Slack and Teams run with member
  rights. Without the remote sandbox they get no shell commands and no skill
  Python runner.
- `POST /v1/sessions` with `channel: "cli"` is for the local CLI only (403
  from a browser).
- With `AIRIN_TENANT_BASH=0`, org custom tools and org or profile skill code
  are refused as well; server-wide skills still run.
- An org admin's MCP server must stay on public addresses for every request,
  including redirects and sign-in. HTTP MCP servers of an org cannot set
  `env`.
- The Airin Library catalog reads only an install-wide `tapinall` server.
  Design uses the org's own Higgsfield server first, then an install-wide one.

## Deferred

| ID | Finding | Why deferred | Next step |
|---|---|---|---|
| Deps | `tar` 7.5.22 (22 high) inside `pacote`, `node-gyp`, `electron-builder`; `glob` 13.0.7 and `minimatch` 9/10 (moderate) inside `pacote` and Electron tooling; `katex` 0.16 (low) via mermaid 11 | No fixed release in the range the parents accept; forcing tar 8 breaks pacote's stream API, and name-only overrides would also hit the glob 7 / minimatch 3-5 copies. The server never calls pacote's tar extract: plugin packages are read with the tar 8 parser (`7555d859`) | Upgrade when `pacote` moves to tar 8 / glob 14, and `@streamdown/mermaid` to mermaid 13 |
