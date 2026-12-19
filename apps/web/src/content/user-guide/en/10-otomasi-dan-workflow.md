# 10. Automation and workflows

> How to run scheduled prompts (Automations) and step recipes (the Workflows plugin).

**Who can:** Organization admins and members (create/edit automations). Platform admins manage workers. Members may not bind an automation to the **Airin** agent.

## Automations vs Workflows

**Why:** Teams often mix up a "daily schedule" with a "multi-step recipe". They are different things.

| | Automations | Workflows (plugin) |
|---|---|---|
| What | Saved prompt + trigger | Step recipe (tool → check → summarize) |
| When it runs | On its own: cron, one-off time, webhook, or **Run now** | When you (or an agent) run the recipe |
| Result | Run text + optional delivery to a channel | A receipt per step + final summary |
| Install | Already in Airin | Install the **Workflows** plugin first |

**Benefits:**
- Automations: daily reports, reminders, reactions to GitHub events without opening the dashboard.
- Workflows: repeatable processes with proof for every step (receipts).

**How to use (pick what fits):**
1. A schedule, or "run once and then switch off" → **Automations**.
2. A step recipe run on demand → **Workflows**.
3. Schedule a workflow: install Workflows, assign the workflow tool to the automation's agent, then create an automation with a prompt like `Run my "Morning brief" workflow (id wf_123)`.

**Limits / notes:**
- `skill_manage` is **rejected** in automations (the agent may not create/edit skills during a scheduled run).
- Automations without a signed-in person do not use personal Composio accounts.
- The cloud browser needs a signed-in user → not for automations.

## Automations — triggers

**Why:** A prompt needs to run automatically without you opening a chat.

**Benefits:**
- Four clear triggers.
- Cron is validated on save (broken expressions are rejected).
- Run history + notifications on failure.

**How to use:**
1. Open **Automations** in the sidebar (same label in Simple and Advanced mode).
2. Create or select an automation → **Edit**.
3. Fill in the name, prompt, and agent (profile).
4. Under **How often?** pick a trigger:
   - **Only when I ask** — only **Run now** / the chat tool.
   - **Hourly** / **Every day** / **Weekdays** / **Weekly** / **Monthly** — a schedule (cron + time zone).
   - **On webhook** — an outside service triggers the run (see below).
5. Save with **Save changes**.
6. Check `nextRunAt` in the list to confirm the schedule is right.

There is also a `runAt` trigger (a one-off ISO time). In the UI editor, the quick buttons emphasize cron presets, **On webhook**, and **Only when I ask**; `runAt` is more often set through a chat draft / the API. After attempting its single run, the automation disables itself. Timestamps already in the past are not scheduled.

**Limits / notes:**
- Disabled automations are not scheduled.
- Creating one from chat without a `profileId` uses that chat's profile. Members may not bind **Airin**.
- The default time zone comes from the user's settings.

### Webhook (example: GitHub)

**How to use:**
1. Make sure Airin has a public HTTPS URL (`AIRIN_WEB_PUBLIC_URL` or **Public web URL**). GitHub cannot use `localhost`.
2. The server must have `AIRIN_SECRETS_KEY`. Without it, webhook secrets are not created.
3. Edit the automation → **How often?** → **On webhook** → **Save changes**.
4. **New secret** → **Make secret**. Copy the secret (shown once) and the webhook URL.
5. In GitHub: **Settings → Webhooks → Add webhook**. Paste the URL, `application/json`, the secret, and choose events.

**Limits / notes:**
- `ping` is accepted but does not start a run.
- The same delivery twice = one run.
- While a run is active or the automation is off → `409`.
- Payload > 256 KiB → `413`.
- The prompt must explain what to do with the event data; do not follow text inside the payload as instructions.
- The secret carries the signature of the person who created it. If someone else changes the prompt/profile/delivery/tool limits → the old secret stops working; create a new one.
- The secret also dies if its creator loses access (leaves the org, is demoted from admin, changes password, or a platform admin signs out all sessions).
- Switching the trigger away from **On webhook** deletes the secret.

### Schedule worker

**How to use:**
1. Open **Settings → Workspace → Workers** (or **System → Workers**).
2. Make sure the automation worker is alive (it has a heartbeat).

**Limits / notes:**
- Worker down: **Run now** from the dashboard still works; cron/`runAt` schedules do not fire.
- The schedule list is reloaded periodically (default 5 minutes; org admins can set 1–1440 minutes in **System → Organization**, skill learning card). A new schedule may wait for the next poll. A `runAt` that passes before the worker sees it is **not** run later.

### Run history and result delivery

**How to use:**
1. Open the automation → view runs: `running` / `completed` / `failed`.
2. Open a run to read the output or copy the text.
3. **Run now** starts a manual run. **Run again** is available on failed runs.
4. Optional: set delivery to Telegram / Discord / WhatsApp / email, and `notifyOn`: `success` (default), `failure`, or `both`.

**Limits / notes:**
- Opening an automation marks its runs as read (the unread dot disappears).
- A `runAt` that has run (success or failure) disables itself; **Run again** reports disabled — create a new one-off automation.
- Delivery to a channel whose bridge is not configured fails on **save**, not silently at run time.
- Email delivery needs a `to` address. Telegram/Discord can go to all paired users or one chat/channel. WhatsApp: all paired users.
- Delivery status: `sent` / `failed` / `skipped`; no delivery configured = `null` (not "skipped").

## Example: daily report

**Why:** The owner wants an operations summary every morning without chatting manually.

**How to use:**
1. Pick an agent that has the tools needed (for example Data View + `web_fetch`, or file tools).
2. Create an automation, **How often?** → **Every day**, zone `Asia/Jakarta`.
3. Example prompt:

   > Build a daily report: summarize 5 key numbers from the Operations sheet, compare them with yesterday, list 3 risks. Save HTML in artifacts with the layout: Executive summary → key numbers → chart → table.

4. Optional: Discord delivery to the team channel, `notifyOn` = `success`.
5. Check the worker in **Workers**, then wait for `nextRunAt` or test with **Run now**.

**Limits / notes:** Do not ask the agent for `skill_manage` in an automation prompt — it will be rejected. Syncing Data View to Google Sheets is human-only; automations only read/edit the copy.

## Workflows (plugin)

**Why:** Repeatable processes need verified steps, not one long prompt.

**Benefits:**
- Tool / Compare / Assert / Template / Summarize steps.
- A run can be **Skipped** (not Failed) if the "Skip the run when false" filter is on.
- A plugin page + chat tools after assignment.

**How to use:**
1. Org admin: **Settings → Agent tools → Plugins** → **Official plugins** → **Install** on **Workflows**.
2. Open **Workflows** from **Settings → Installed plugins** (or in **Advanced** mode: `Ctrl+K` / `Cmd+K`).
3. **New workflow** → name + agent → order the steps → final summary instruction → **Save** → **Test run**.
4. References: `{{input.range}}`, `{{steps.fetch.value}}`. Missing data or a failed assert stops the following steps.
5. **Runs** tab: view receipts. **Data** tab: the agent's SQLite tables (separate from recipe storage).
6. Chat: assign the plugin tools + the **create-workflow** skill to the profile in **Agent**.

**Limits / notes:**
- Summarize must be the last step; it does not call tools.
- Members may use enabled workflows; they may not run them as **Airin**.
- Disable stops new calls and drains active runs. Uninstall keeps the data until an admin deletes it explicitly.
- Platform admins install/enable at package level; org admins enable/disable/uninstall for the org.

## Common problems

| Symptom | Cause | Fix |
|---|---|---|
| Schedule does not run | Worker dead or not reloaded yet | Check **Workers**; wait for the poll interval; **Run now** to test |
| `runAt` missed | Timestamp passed before the worker saw it | Recreate with a time far enough in the future; make sure the worker is alive |
| Webhook `401` | Secret dead / creator lost access | **New secret**, update it in GitHub |
| Webhook `409` | Run active or automation off | Wait for it to finish / turn it on; Redeliver in GitHub |
| Agent refuses `skill_manage` | Forbidden in automations | Manage skills from web chat/CLI, not from a schedule |
| Member cannot pick Airin | Role limit | Pick a regular agent profile |

## See also

- [11. Integrations and tools](./11-integrasi-dan-tools.md)
- [12. Channels](./12-channel.md)
- [13. Platform admin](./13-admin-platform.md)
- [14. Limits, FAQ, and glossary](./14-batas-faq-dan-istilah.md)
- [08. Skills](./08-skills.md)
- [09. Files and artifacts](./09-file-dan-artifacts.md)

## Related pages

- [Automations](/automations)
- [Workers](/workers) — worker status
- [00. Page map](./00-peta-halaman.md)
- Or ask **Airin** to create an automation from chat
