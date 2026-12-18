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
| M-08 | Org admins added existing accounts of other orgs directly | An existing account must be invited | `9520c6af` |
| M-09, L-01 | Proposal review and invite acceptance were check-then-set | Both are claimed in the database first, released on failure | `97fc511b` |
| M-10 | Signed webhook bodies could be replayed under a new delivery id | The body hash is claimed too | `8401345d` |
| M-11 | Skill review hashed only `.py/.js/.ts` | Every runnable file needs review (code types, `#!`, execute bit, `.pyc`, `package.json`); the Python runner ignores `__pycache__` | `e325dbd5`, `f268cfec` |
| M-12 | A member's pack import attached the org's MCP servers | Only a platform admin's import attaches MCP servers | `d1261464` |
| L-02 (part) | MFA re-auth routes used the general rate limit | They use the auth budget; IPv6 counts per /64 | `08717f92` |
| L-03 | Setup restore checked "no admin yet" only before the upload | Checked again after the upload and before the data moves | `06998f3b` |
| L-04 (part) | Public waitlist wrote audit rows with no strict limit | Uses the auth budget | `08717f92` |
| L-06 | MCP SSRF guard: hex IPv4-in-IPv6 and redirects | All IPv4-in-IPv6 forms are read; each redirect hop is checked | `493efed7` |
| L-07 | WhatsApp re-deliveries started duplicate turns | Repeated message ids are dropped | `d30b5a9d` |
| L-08 | Any member changed the install-wide language | Platform admin only; members change their browser language | `89b05051` |
| L-09 | Web-push subscriptions had no limit | Ten newest browsers per user | `492cd3f7` |
| L-10 | The Composio callback query could swap the connected account | The id from the link wins; a different one gets 400 | `d6dd75a3` |
| L-11 | Org admins could lift the platform's LLM quota | Quota fields need a platform admin | `435f28bd` |

## Dependencies

Checked against OSV.dev on 2026-12-18.

- `tar` 7.5.22 to 8.1.8 (23 advisories, fixed in 8.0.2). The org release
  cooldown pins 8.1.8. `readNpmPackage` moved to the tar 8 pull parser. Commit
  `7555d859`.
- Overrides within the same major: `vite` 8.3.7, `cross-spawn` 7.1.1, `ws`
  8.23.0, `react-router` 7.18.5, `dompurify` 3.5.0, `@hono/node-server` 2.1.6,
  and in the runtime image `hono` 4.13.17. Commit `bb48209e`.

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

## Deferred

| ID | Finding | Why deferred | Next step |
|---|---|---|---|
| M-07 | Email change takes effect without proving ownership of the new address | Needs a verification-token flow and email UI. The M-08 fix closes the escalation path (direct add of an existing account) | Send a confirmation link to the new address; apply the change on confirm |
| L-02 (rest) | No per-account MFA failure counter | Needs a schema change | Count failures per user in the database with backoff |
| L-04 (rest) | Waitlist has no CAPTCHA or email dedup | Product decision | Store entries in their own table, dedup by email |
| L-05 | Google Meet pairing and capture pools are global | A per-address cap needs the proxy-aware client address that the rate limiter uses; behind a proxy every client shares one address | Pass the limiter's client address to `startPairing` and the capture upgrade |
| Deps | Major upgrades: `katex` 0.18, `minimatch` 11, `glob` 14, `css-what` 8, `semver` 5/6 copies, the `tar` 7 copies in `pacote`, `node-gyp` and `electron-builder` | Breaking upgrades in transitive dependencies | Upgrade the parent packages |
