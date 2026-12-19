# 12. Channels

> Chat with Airin over Web, Telegram, WhatsApp, Discord, Slack, Teams, CLI, and Desktop — setup, commands, and comparison.

**Who can:** Organization admins or platform admins connect channels per agent. Channel users must be paired or on the allowed list, except with the "everyone in the workspace" option in Slack.

## Mental model

- A channel = a chat door to **one agent profile** in **one organization**.
- Set up in **Agent → [agent] → Channels → …** (the profile route). In Simple mode, pick the agent from **Your team**, then open that agent's channels.
- The bridge worker must be **Start**ed for messages to come in.
- One bot/app/channel account may not be used by two profiles.

## Web

**Why:** The full dashboard — chat, files, settings, automations.

**Benefits:** Streaming, attachments, Cognito, artifact preview, admin UI.

**How to use:** Sign in to the dashboard (production example: https://useairin.id). Switch **Simple** / **Advanced** mode from the user menu at the bottom of the sidebar.

**Limits / notes:** Chat history is private per owner. Cognito = temporary, not saved, does not write memory.

## Telegram

**Why:** Chat from a phone / group with a Telegram bot.

**How to use:**
1. **Agent → Channels → Telegram**.
2. Create a bot: **Create with QR** (getairin.cloud manager) or paste a token from `@BotFather`.
3. Copy the pairing code → send it in a private chat to the bot.
4. Optional: **Allowed users** (numeric IDs).
5. **Start** the bridge. For groups: turn off Group Privacy in BotFather, then remove and re-add the bot.
6. Voice transcripts: set an OpenAI audio model in **AI Providers**.

**Commands:** `/start` `/help` `/stop` `/clear` `/compact` `/new` `/org` `/profile` `/status` (they report the fixed owner; they do not switch org/profile).

**Limits / notes:** Input: text, photos, voice (if Whisper), pdf/docx/txt/csv documents. Artifacts: share link + native attachment ≤5 MB. In groups it only answers mentions / replies to the bot / slash commands (unless you change a similar policy).

## WhatsApp

**Why:** Private or group chats from a linked number.

**How to use:**
1. **Agent → Channels → WhatsApp** → **Connect WhatsApp**.
2. **Start** the bridge → pairing code or QR (**Linked Devices** on the phone).
3. The owner is paired automatically; add **Allowed numbers** (with country code, e.g. `+628…`).
4. Groups: by default it answers when the number is mentioned / the bot is replied to / a `/command`. Turn off **Only reply when mentioned in groups** to answer everything; **Reply to unpaired group members** for senders who are not paired.

**Commands:** `/help` `/status` `/org` `/clear` `/new` `/compact` `/stop` `/attach`.

**Limits / notes:** One WhatsApp account = one profile across the whole install. Artifacts/documents ≤16 MiB. The number's org is fixed (`/org` does not switch orgs). **Disconnect** deletes credentials+pairing; **Stop** keeps the link.

## Discord

**Why:** DMs and Discord servers/threads.

**How to use:**
1. Discord Developer Portal: create a bot, copy the token, turn on **Message Content Intent**.
2. Invite with the `bot` + `applications.commands` scopes and permissions to send messages/files/threads.
3. Paste the token in **Agent → Channels → Discord** → Save → pair in the bot's DM.
4. **Start** the bridge. Optional **Allowed users** (snowflakes).

**Commands (Discord slash `/`):** `/start` `/help` `/stop` `/clear` `/compact` `/new` `/sessions` `/resume` `/close` `/status` `/org` `/profile`. In a server: a mention/reply opens a new thread.

**Limits / notes:** Incoming images ≤10 × 5 MB (jpeg/png/gif/webp); other attachments/voice not yet. Artifacts: share link; native up to ~8 MB (docs). Without the Intent → log `Used disallowed intents`.

## Slack (pairing in DM only)

**Why:** Socket Mode — no inbound public URL needed.

**How to use:**
1. **Channels → Slack** → **Copy manifest** → create an app From a manifest in Slack.
2. Copy the `xoxb-` bot token and the `xapp-` app token (`connections:write`) → **Save**.
3. **Start** the worker.
4. Pairing: open the **Airin** app → **Messages** tab → send the code (not in a channel).
5. Optional: **Everyone in the workspace** (needs `users:read`; guests/Connect still need pairing) or **Allowed users** (`U…`/`W…` IDs).
6. Channels: `/invite @Airin`, then `@mention` → continue in the thread.

**Commands (`!` prefix):** `!help` `!new` `!clear` `!stop` `!status`.

**Limits / notes:** Text only — images/files/artifacts not yet. One Slack app = one profile. Pairing in a channel is ignored.

## Microsoft Teams (no files)

**Why:** Ask the agent in a personal chat / channel mention.

**How to use:**
1. A public HTTPS URL + `AIRIN_WEB_PUBLIC_URL`; copy the **Messaging endpoint** from Airin.
2. Register an Entra app (single tenant) + client secret; create an Azure Bot; enable the Teams channel.
3. Paste the Tenant ID / Client ID / Client secret in **Channels → Microsoft Teams** → **Save** → **Start** the worker.
4. Upload the app package in Teams (Personal + Team scopes).
5. Pairing: a code in personal chat (10 minutes, single use). Or **Allowed users** (Entra Object IDs).

**Commands (`!`, mention first in channels):** `!help` `!new` `!clear` `!stop` `!status`.

**Limits / notes:** Text only — **no files, images, voice, meetings, or group chats**. Replies split at ≤6000 characters. Max ~16 activities queued/active (4 per conversation). One bot = one agent connection.

## CLI

**Why:** Chat in the terminal; coding agents from a local project folder.

**How to use:**
1. Run the Airin server.
2. `bun run cli` (or the equivalent binary in your deployment).
3. Flags: `--org` / `--profile` / `--theme`. Remote must be HTTPS.

**Slash commands:** `/help` `/profile` `/model` `/thinking` `/compact` `/clear` `/status` `/soul` `/user` `/create` `/learn` `/paste` `/debug` `/org` `/exit`.

**Limits / notes:** PNG/JPEG/GIF/WebP images ≤5 MB, max 10 per message. `bun run cli -- rotate-token` rotates the local token.

## Desktop

**Why:** A local app with a built-in server+web (no separate Docker).

**How to use:** Download the desktop release → open it → account/org wizard → set a provider. macOS 15+ Apple Silicon; Windows installer when available (check the releases).

**Limits / notes:** Data lives in the desktop's own store (it does not auto-import `~/.airin`). **File → Export/Import recovery key** before moving backups. Mic/camera/notifications are off in the preview. Closing the app = stops the server, automations, and channel workers.

## Command matrix (brief)

| Action | Web | Telegram | WhatsApp | Discord | Slack | Teams | CLI |
|---|---|---|---|---|---|---|---|
| Help | UI | `/help` | `/help` | `/help` | `!help` | `!help` | `/help` |
| New chat | **New chat** / `/new` | `/new` | `/new` | `/new` | `!new` | `!new` | (new session) |
| Clear history | UI | `/clear` | `/clear` | `/clear` | `!clear` | `!clear` | `/clear` |
| Stop reply | Stop | `/stop` | `/stop` | `/stop` | `!stop` | `!stop` | — |
| Status | UI / Workers | `/status` | `/status` | `/status` | `!status` | `!status` | `/status` |
| Compact | UI | `/compact` | `/compact` | `/compact` | — | — | `/compact` |
| Attach artifact | chip / Files | ask to send | `/attach` | ask / `/attach` | — | — | — |

## Channel comparison table

| | Web | Telegram | WhatsApp | Discord | Slack | Teams | CLI | Desktop |
|---|---|---|---|---|---|---|---|---|
| Main setup | Sign in | Bot token / QR | Link device | Bot token + Intent | Manifest + 2 tokens | Azure + HTTPS | Server + CLI | Installer |
| Public URL | For OAuth/share | Recommended for share | Recommended for share | Recommended for share | Not required (Socket) | **Required** | Remote: HTTPS | Local |
| Pairing | Airin account | DM code | Link + allowed | DM code | **DM only** | Personal chat | CLI login | Local account |
| Incoming files | Yes (≤5 MB chat) | Yes (limited) | Yes (≤16 MiB outgoing) | Images only | No | No | Images | Like web |
| Outgoing artifacts | Preview/download | Link + ≤5 MB | ≤16 MiB | Link + ≤8 MB | No | No | — | Like web |
| Groups / channels | — | Mention | Mention/option | Mention/thread | Mention/thread | Mention every message | — | — |
| Email tool | Org admin | Rejected | Rejected | Rejected | — | — | Per session | Like web |

## Common problems

| Symptom | Cause | Fix |
|---|---|---|
| Channel silent | Worker stopped / wrong token | **Start** in Channels; check the token |
| Discord does not reply in a server | Intent off / not paired | Turn on Message Content Intent; pair in DM |
| Slack code does not connect | Sent in a channel | Send it in the app's **Messages** DM |
| Teams does not reply | Endpoint / HTTPS | Match the Messaging endpoint; check the WebSocket/HTTPS proxy |
| WhatsApp group silent | Mention policy | Mention the number / change the group toggle |
| Bot "already in use" | Account bound to another profile | Disconnect on the old profile or create a new bot |

## See also

- [05. Chat](./05-chat.md)
- [04. Agents](./04-agen.md)
- [10. Automation and workflows](./10-otomasi-dan-workflow.md)
- [11. Integrations and tools](./11-integrasi-dan-tools.md)
- [13. Platform admin](./13-admin-platform.md)
- [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md)

## Related pages

- [Profiles](/profiles) → pick an agent → Channels
- [Workers](/workers)
- [00. Page map](./00-peta-halaman.md)
