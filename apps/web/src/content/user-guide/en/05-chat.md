# 05. Chat

> This chapter covers starting a chat, attachments, the model picker, slash commands, tasks, questionnaires, tool display, history, the last chat in Simple, new chats, branches, Cognito, BTW, usage, and sharing artifacts.

**Who can:** All Members and organization Admins in the active organization. Some controls (model picker, `/btw`, slash skills, usage) are **Advanced** mode only. `/add-*` commands: Platform admin.

## Start a chat

**Why:** You want to talk with one agent about one topic.

**Benefits:**
- One agent, one chat space.
- Simple mode = one continuous thread (like Grok): the agent's last chat is always continued; there is no **New chat**.

**How to use:**
1. **Simple** mode: in **Your team**, choose an agent. That agent's last chat opens (not always empty).
2. **Advanced** mode: choose an agent in the rail, then open a chat from **Recents** or **New chat**.
3. Type a message in the composer. Send.
4. Chat history is private per user (the chat owner). Platform admins can open a deep link for support.

**Limits / notes:**
- A chat belongs to the user who created it. Other members do not see your personal history.
- Simple mode: opening an agent = continuing the same thread (refresh / `/new` does not create an empty session).

## Attachments

**Why:** You want the agent to read photos, PDFs, or spreadsheets.

**Benefits:**
- Attach files from the attachment button in the composer.
- Both Simple and Advanced modes support attachments.

**How to use:**
1. In the composer, press **+** → **Files and photos** / **Attach images or documents**.
2. Choose images or documents.
3. Send them with the message.

**Accepted types:**
- Images: jpeg, png, gif, webp
- Documents: pdf, docx, xls/xlsx/xlsm/xlsb, csv, txt, md

**Limits / notes:**
- Maximum **5 MB** per file (image or document).
- Maximum **10** attachments per message.
- Folder upload: up to 10 files, **20 MB** total.
- Scanned PDFs without text: no OCR — the agent cannot read page images.

## Model picker

**Why:** One turn needs a different model or “thinking” level.

**Benefits:**
- Change the model without changing the profile permanently (the choice is saved per agent in the browser).
- ACP agents show models and effort from the external agent.

**How to use:**
1. **Advanced** mode only. **Simple** mode uses a minimal composer — no model picker.
2. In the composer, open the **Select model and effort** control (fallback label **Model**).
3. Optional: set **Thinking effort** when available.
4. Send the message; the turn uses that choice.

**Limits / notes:**
- The profile's default model stays in **Profiles** (see [04. Agents](./04-agen.md)).
- ACP profiles: model/effort come from the ACP agent session, not the regular workspace model list.

## Slash commands and mentions

**Why:** Shortcuts for skills, new chats, side questions, or assigning capabilities.

**Benefits:**
- Type `/` for a list of commands and skills.
- Type `@image` to ask for an image generated from the message.

**How to use:**
1. **Advanced** mode (full): type `/` in the composer. Choose from the list.
2. **Simple** mode: minimal composer; `/new` can still be used if wired. Slash skills, `/btw`, and `/add-*` are not wired in Simple.
3. Main commands:

| Command | Function |
|---|---|
| `/new` | Start an empty chat with the current agent (client only; not sent to the model) |
| `/btw` or `/btw …` | Open **Side chat** for a side question (Advanced, main chat page) |
| `/skill skill-name` | Invoke a skill assigned to the agent |
| `/learn` | Distil a skill from a source (only if the agent has the `manage-skills` skill) |
| `/enable-learning-loop` | Turn on automatic learning after complex turns (org setting) |
| `/add-plugin` | Plugin activation dialog (Platform admin) |
| `/add-tool` | Tool assignment dialog (Platform admin) |
| `/add-mcp` | Custom connector assign/add dialog (Platform admin) |
| `/add-skill` | Add a skill from GitHub or ZIP dialog (Platform admin) |
| `/open <plugin>` | Open an available plugin page |
| `@image` | Ask for an image generated from your message |

4. Skills hidden from the `/` picker (still reachable via other flows): `create-automation`, `manage-skills`, `update-profile-memory`, `archive-profile-memory`, `artifact-design`.
5. The **+** menu also has a **Slash commands** entry (“Skills and shortcuts with /”).

**Limits / notes:**
- `/learn` and `/enable-learning-loop` need the right skill/org context.
- `/add-*` is Platform admin only in the UI.

## Tasks (todos)

**Why:** Long tasks need a visible list of steps while the agent works.

**Benefits:**
- The **Tasks** panel shows `done/total` progress.
- The active task title is visible while running.

**How to use:**
1. **Advanced** mode: the panel appears above the composer when the agent has an active task plan (`aria-label` **Agent task plan**).
2. Follow the status until done. No need to press anything unless you stop the turn.

**Limits / notes:**
- The **Simple** (minimal) composer does not stack the Tasks panel like Advanced.
- While a questionnaire is active, the Tasks list is cleared in the composer.

## Questionnaires

**Why:** The agent needs structured answers (choices) before continuing.

**Benefits:**
- **Question n of m** navigation.
- **Continue** / **Submit** buttons.

**How to use:**
1. The agent calls the `ask_user_question` tool. When it finishes, a questionnaire panel appears in the thread.
2. Answer each question. **Continue** to go on; **Submit** at the end.
3. The answers are sent as part of the next message.

**Limits / notes:**
- The panel appears after the questionnaire tool finishes and while it is still active.
- Don't send a conflicting regular message while the panel waits for answers — finish the questionnaire first.

## Tool display

**Why:** You want to see what the agent is doing (web search, reading files, sub-agents).

**Benefits:**
- Timeline rows: tool action + expandable details.
- Special rows: web search, web fetch, image generation, workflow, thinking.
- `sub_agent`: task title + live status, then a summary.

**How to use:**
1. Send a request that triggers a tool.
2. In the reply, open the tool row for details.
3. **Simple** mode: tool details are collapsed (more compact). **Advanced** mode: details are more open.

**Limits / notes:**
- Tools that are not assigned do not appear.
- Read-only chats / limited turns: some tools (including `send_to_bot`) are unavailable.

## Recents and history

**Why:** You want to return to an old chat.

**Benefits:**
- **Recents** (Advanced): session list, search, pin, rename, delete.
- Simple: the **Chat history** / **Resume conversations** panel.

**How to use:**
1. **Advanced** mode: see **Recents** in the sidebar. Search chat names. Open, **Rename chat**, or **Delete chat?**.
2. **Simple** mode: open history from the agent UI → **Chat history** (resume an old thread if needed). There is no **New chat** button.
3. Cognito chats are not saved in history (see Cognito).

**Limits / notes:**
- The **Recents** label in Advanced is always in English.
- Deleting from the UI removes a chat from the active list; deep links / search may still find certain closed sessions (closing via the `close_session` tool does not delete permanently).

## Last chat in Simple (continuous thread) and New chat in Advanced

**Why:** Simple is like Grok: one session per agent, always continued. Advanced still sometimes needs a blank page.

**Benefits:**
- Simple: one continuous thread per agent (refresh / reopening continues the same thread).
- Simple escape: `/new` or `/new session` opens an empty chat and re-locks to the new session.
- Advanced: **New chat** / `/new` = empty session, same agent brief.

**How to use:**
1. Simple: choose an agent → the last thread opens and keeps being used.
2. Simple: type `/new` (or `/new session`) when you want to start over.
3. Advanced: **New chat** in the sidebar / empty state, or `/new`.

**Limits / notes:**
- The last chat is stored per browser and per agent.
- `/new` / `/new session` must be exact (no other text).

## Branch

**Why:** You want to branch from a specific answer without changing the main thread.

**Benefits:**
- Branch into a new chat from a valid assistant message.

**How to use:**
1. On an assistant message (not failed/streaming), open the ⋮ menu.
2. Choose **Branch in new chat**.
3. Continue in the branch chat.

**Limits / notes:**
- Only assistant messages are branchable (they have a history index and `createdAt`).
- A branch does not delete the original chat.

## Cognito

**Why:** You want to ask without saving to history or memory.

**Benefits:**
- Temporary chat: not in History, does not write memory.
- Good for trials or brief sensitive data.

**How to use:**
1. Turn on the **Cognito mode** control (tooltip: not saved, not written to memory).
2. Chat as usual.
3. Turn Cognito off → the session is cleared; start a new normal chat.

**Limits / notes:**
- The control is visible in the empty state or when already in Cognito.
- The BTW **Side chat** is always Cognito.
- Cognito does not propose org memory and does not run `skill_manage`.

## BTW (Side chat)

**Why:** You want a side question without leaving the main chat.

**Benefits:**
- A **Side chat** panel alongside.
- You can send a question directly with `/btw question`.

**How to use:**
1. **Advanced** mode, on the main chat page.
2. Type `/btw` or `/btw what is the difference between X and Y?`.
3. The side panel opens; send / continue there.
4. Close the panel when done.

**Limits / notes:**
- Not wired in the Simple composer.
- Side chat = Cognito (not in the main history).

## Usage

**Why:** You want to see tokens / cost per reply and remaining context.

**Benefits:**
- A **Usage** badge under assistant message actions (In / Out / Total / Cost).
- A **Context Usage** ring in the Advanced composer (% Full; System prompt / Tool definitions / Conversation).
- Setting: **Token usage in chat**.

**How to use:**
1. **Advanced** mode. Turn on **Token usage in chat** in **Settings** ([/settings/preferences](/settings/preferences)) ([Settings / Preferences](/settings/preferences)) if needed.
2. After a reply, open the **Usage** badge.
3. See the context ring in the composer or the **Context** status panel.

**Limits / notes:**
- **Simple** mode (owner): the usage badge is hidden even if the setting is on.
- The context ring is only in the full composer (Advanced).

## Share artifact

**Why:** You want to give a public link to a report/file without the recipient logging in.

**Benefits:**
- **Share artifact** publishes a snapshot + a copyable link.
- **Update snapshot** refreshes the public copy after you edit in the dashboard.

**How to use:**
1. Open the artifact preview from the chip in chat or from **Browse Files → Artifacts**.
2. Action menu → **Share artifact**.
3. Confirm **Publish artifact link?** → **Publish**. Copy the link.
4. After manually editing the artifact: **Update snapshot** so the public link follows.
5. Revoke the share via the share control if needed.

**Limits / notes:**
- Publish = a **snapshot** at publish time. Agent rewrites do not automatically update the snapshot.
- Public HTML/SVG does not run inline on the app origin (safe from scripts against your session).
- Per-channel file send limits (Telegram ≤5 MB native, WhatsApp ≤16 MiB, etc.) differ from share links — see [09. Files and artifacts](./09-file-dan-artifacts.md) and [12. Channels](./12-channel.md).

## Common problems

| Symptom | Cause | Solution |
|---|---|---|
| File rejected | > 5 MB, unsupported type, or > 10 files | Shrink / change format / reduce count |
| No model picker | Simple mode | Switch to Advanced, or set the model in Profiles |
| `/btw` doesn't work | Simple, or not the main chat page | Advanced + main chat |
| Chat empty though it existed yesterday | Another browser, or **New chat**/Cognito | Check **Chat history** / **Recents** in the same browser |
| Usage not shown | Simple, or the token setting is off | Advanced + turn on **Token usage in chat** |
| Share link is outdated | Snapshot not updated after editing | **Update snapshot** |

## See also

- [01. Getting started](./01-mulai.md)
- [04. Agents](./04-agen.md)
- [06. Agent teamwork](./06-kerja-tim-agen.md)
- [08. Skills](./08-skills.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)
- [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md)

## Related pages

- [Chat](/chat)
- [Groups](/groups)
- [Guide](/guide)
- [00. Page map](./00-peta-halaman.md)
