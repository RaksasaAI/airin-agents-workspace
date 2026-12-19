# 09. Files and artifacts

> This chapter explains the **Files** page: viewing, previewing, editing, sharing, and sending the agent's work output (HTML reports, Word, slides, images) — plus per-channel limits.

**Who can:** Platform admins see **All files**, **Artifacts**, and **Knowledge**; Members and Organization admins see their own **Artifacts** (files created with the agent) and can preview / download / share / delete them; every authorized organization member can read artifacts through chat attachments.

## Files page (Browse Files)

**Why:** Agent output (reports, scripts, images, documents) needs one place to reopen, edit, and share it.

**Benefits:**
- Three clear views: the whole workspace, artifacts only, or knowledge.
- Search, type filter, list/grid, folders, pins.
- The page follows the active chat agent (or the organization default if there is none).

**How to use:**
1. Open **Chat → Browse Files** (navigation label **Browse Files**).
2. Pick an agent if needed (Files switches agents in place).
3. Choose a tab:
   - **All files** — browse the profile's workspace folders (artifacts, soul/memory, custom tools, etc.). Pinned files appear first. (Platform admin.)
   - **Artifacts** — saved outputs; search all artifacts (full path); list or grid.
   - **Knowledge** — documents for `knowledge_base_search` (see [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)). (Platform admin on this page.)
4. The initial list shows **30** folders/files; **Show more** adds 30 more.
5. Each file shows its type (from the extension), size, modified time, and in list view who created it (**Created by** is empty for older files / files from `bash` / the coding agent).
6. Artifact action menu: **Rename**, **Download**, **Delete**, plus share actions.

**Limits / notes:**
- Members/org admins: only their own **Artifacts** on the Files page — no full workspace browsing or Knowledge.
- Unknown extensions: text preview if the content is valid UTF-8 (e.g. `Dockerfile`).

## Preview and table of contents

**Why:** You want to read the output without downloading it first.

**Benefits:**
- Preview matched to the file type.
- Long Markdown gets **Contents** (a table of contents), the same in chat, Files, and the public share page.

**How to use:**
1. Click a file in **Artifacts** or **All files**.
2. Preview:
   - Markdown — rendered; toggle to raw source; **Contents** if there are ≥2 headings (h1–h3)
   - HTML — sandboxed frame
   - Images — inline + download
   - Video — MP4, WebM, MOV, OGV
   - PDF — document preview
   - Code — highlighted by extension
   - Text / CSV / logs — text or table
   - Word (`.docx`) — converted to Markdown for reading
3. Click a **Contents** entry to jump to the heading (duplicate headings are handled per occurrence).

**Limits / notes:**
- In **All files**, raw image/video/PDF/text previews only work for files ≤ **10 MB**. Above that: **Download file**.
- The `.docx` preview conversion doesn't use the same raw size limit.

## Editing artifacts

**Why:** Numbers or wording in a report often need a small fix without asking the agent to redo it from scratch.

**How to use:**
1. Open the preview of a Markdown artifact or a delimited spreadsheet.
2. Edit the source in place, then save. The timestamp is updated; if saving fails, the editor keeps its contents so you can try again.
3. Use **Rename** / **Delete** from the action menu when needed.

**Limits / notes:**
- In-place editing is limited to Markdown and delimited spreadsheet sources.
- A `.docx` cannot be overwritten with the Markdown from its preview — ask the agent for a new `write_docx` if the Word file needs revising.

## HTML → PDF

**Why:** A PDF is easier to send, print, or attach than an HTML page.

**How to use:**
1. In web chat: open the HTML artifact → action menu → **Download as PDF**. The browser opens the print dialog; choose **Save as PDF**. The output follows the preview (decks with a print size: one slide per page).
2. On Telegram / Discord / WhatsApp / Slack / Teams: ask the agent to "make a PDF". The server prints the HTML with headless Chrome and saves the PDF as a new artifact.

**Limits / notes:**
- The server needs Chrome/Chromium. The default Docker image doesn't include Chrome; build with `INSTALL_CHROMIUM=true` and run with `AIRIN_CHROME_NO_SANDBOX=true` if needed. Or set `AIRIN_CHROME_PATH`.
- Without Chrome, the agent asks an admin to install headless Chrome.
- Slack and Teams **can't send files yet** — the PDF stays in the artifacts folder.

## Public share `/s/:token`

**Why:** A recipient outside Airin needs to open one file without logging in.

**Benefits:**
- A token link that needs no account.
- A snapshot taken at publish time (not always the live file).
- HTML/SVG doesn't run inline on the app's origin (safe from scripts against your session).

**How to use:**
1. Artifact menu → **Share artifact**.
2. **Publish** → copy the link (`/s/…`).
3. Editing the artifact in the dashboard refreshes the snapshot. Rewrites by the agent do **not** refresh it automatically — use **Update snapshot**.
4. Revoke the share from the share controls when the link should no longer open.

**Limits / notes:**
- Snapshot = a copy at publish/update time, not a live stream of the file unless you update it.

## Word documents (`write_docx`)

**Why:** A client asks for a real Word file, not Markdown.

**How to use:**
1. Make sure the agent has the `write_docx` tool (default on system profiles; assign it manually to custom agents if needed).
2. Ask: "create a Word document …". The agent sends Markdown to `write_docx`; the resulting `.docx` lands in the workspace / `artifacts/`.
3. Don't ask the agent to write raw HTML/XML to a `.docx` path with `write_file` — Word will show the raw markup.

**Limits / notes:**
- Under `artifacts/`, conflicting names get a unique name (nothing is silently overwritten).
- The Word preview in Files is a read-only conversion.

## Slide decks

**Why:** Presentations need a fixed, tidy 16:9 layout both on screen and as a PDF.

**How to use:**
1. Ask the agent to make slides/a deck/a pitch. The agent loads the `slide-deck-design` skill.
2. Output: one HTML file in `artifacts/` (e.g. a quarterly results deck).
3. On screen: one 16:9 slide per view; speaker notes if any.
4. PDF: one slide per page via **Download as PDF** / server printing.

**Limits / notes:**
- The deck skill replaces the `artifact-design` theme rules for presentations (light theme by default; offline, no font CDN).
- One idea per slide; facts come only from you.

## Images (brief)

**Why:** You need a quick visual from a text prompt.

**How to use:**
1. Set up the backend in **Settings → AI Providers → Image generation** (ChatGPT subscription by default, or `gpt-image-2` / an OpenAI-compatible model, or **Off**).
2. Ask in plain language, or type `@image` at the start of a word in the web composer and describe what you want.
3. The `generate_image` tool saves a PNG in artifacts and shows it in the chat when in a session.

**Limits / notes:**
- Sizes: `1024x1024` (default), `1024x1536`, `1536x1024`, or `auto`.
- One PNG per call, max **5 MB**. Provider timeout ~180 seconds.
- No image editing/variations — generation from a prompt only.
- The model is chosen in Settings, not from the agent prompt.

## HTML reports with a fixed layout

**Why:** Metric dashboards/reports must be consistent and easy to read in both groups and regular chats.

**Benefits:**
- A locked order from the `artifact-design` skill.
- White background; follows the system light/dark theme.
- In groups, the agent saves the HTML and mentions the path — it doesn't paste the full contents into the chat.

**How to use:**
1. Ask for a "report", "dashboard", or "chart" with the numbers you have.
2. The agent loads `artifact-design`, fills in the locked report template, then calls `save_artifact` to `artifacts/*.html`.
3. Open it from the path in the reply or from the **Artifacts** tab.

**Required order:**
1. Title + **Executive summary**
2. **3–5** key numbers (KPIs)
3. A chart when there is a numeric series
4. Detail table

**Limits / notes:**
- The template's panel/radius layout isn't changed arbitrarily.
- Presentation decks use `slide-deck-design`, not this report template.

## Sending artifacts to channels

**Why:** Teams work in WhatsApp/Telegram/Discord — files need to reach the channel, not just the dashboard.

**How to use:**
1. Save the artifact successfully first (only successful saves enter the send queue).
2. Behavior per channel:

| Channel | What is sent | Native attachment limit |
|---------|--------------|-------------------------|
| **WhatsApp** | Native document (not a share link) for new non-scratch files | ≤ **16 MiB**; above that: download instructions. A natural-language retry = set the deliverable; `/attach` = the latest deliverable file only |
| **Telegram** | Share link after save; optional native document attachment | ≤ **5 MB** |
| **Discord** | Share link; native attachments supported when they fit | ≤ **8 MB** (too large/unsupported → share link only). Ask "send the file" / `/attach` |
| **Slack** | Text; **can't send files yet** | PDF/HTML stay in artifacts |
| **Teams** | **Can't send files** | Keep in artifacts / web share |

3. A failed send does **not** delete the already-saved artifact.
4. Telegram & Discord publish a share link after a successful save (in addition to the attachment rules above).

**Limits / notes:**
- Images from `generate_image` follow the same channel rules (WhatsApp up to 16 MiB native; Telegram share + 5 MB cap; Discord up to 8 MB).
- Channel pairing/command details: [12. Channels](./12-channel.md).

## Common problems

| Symptom | Cause | Fix |
|---------|-------|-----|
| No All files / Knowledge tab | Member/org admin account | Use **Artifacts**; ask a platform admin for Knowledge |
| Empty preview, only Download | File >10 MB (All files) or unsupported type | Download it, or ask the agent to split the file |
| Share still shows an old version | The agent rewrote it without updating the snapshot | **Update snapshot** |
| HTML-to-PDF fails on the server | Chrome/Chromium not ready | Admin sets up Chrome / an image with Chromium |
| WhatsApp doesn't receive the file | >16 MiB or the save failed | Make the file smaller; make sure the save succeeds first |
| Teams/Slack get no attachment | The channel doesn't support sending files yet | Send the `/s/…` share link or download from Files |
| Word file broken in desktop Word | Written as HTML text via `write_file` | Ask again using `write_docx` |
| Image rejected | Tool off / >5 MB / invalid size | Check Image generation; simplify the prompt |

## See also

- [05. Chat](./05-chat.md)
- [06. Agent teamwork](./06-kerja-tim-agen.md)
- [07. Memory and knowledge](./07-memori-dan-pengetahuan.md)
- [08. Skills](./08-skills.md)
- [11. Integrations and tools](./11-integrasi-dan-tools.md)
- [12. Channels](./12-channel.md)

## Related pages

- [Files](/files) — browse artifacts
- [Chat](/chat) — ask the agent to make an HTML report
- [00. Page map](./00-peta-halaman.md)
