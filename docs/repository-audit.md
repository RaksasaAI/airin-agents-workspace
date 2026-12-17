# Repository Audit

## 1. What this repo does

Airin runs AI agents for teams. One server combines model calls, tools, chat history, organization access, channel bridges, and automations. SQLite and local files store durable state.

**Assumed load:** one self-hosted instance, several organizations and users, concurrent chat turns, optional channel/automation workers, and a 512 MB install RAM target. Multiple automation workers are treated as an accidental but reachable operator error, not a supported high-availability design.

| Item | Audit baseline |
| --- | --- |
| Repository | `RaksasaAI/new-airin` |
| Revision | `ba8cb4006caf73f4feeceb9e48c11809dca06add` |
| Root version | `0.4.74` |
| Date | 2026-12-16 |
| Method | Targeted deep source review, caller tracing, full test suite, static checks, dependency audit, secret scan, and runtime security tests on an isolated instance |
| Application changes | None |
| Findings | 38 findings: 11 high, 20 medium, 7 low (AUD-20–26 framework/repo structure; AUD-27 user-reported, reproduced; AUD-28–29 platform model; AUD-30–38 runtime and check results) |
| Runtime status | Isolated instance on `127.0.0.1:4317` with a temporary data directory and fake accounts. No production data, live provider, channel, load test, or external target was used |
| Screenshots | In the PDF only: every menu and feature tested, plus evidence pages for each test group |
| Companion | [Product Technical Overview](./product-technical-overview.md) |

**Handling:** this report contains security findings. Keep it private until maintainers review and fix them. No GitHub issue, advisory, PR, or remote system was created or changed. The issue list below is a local audit backlog, not an export of the GitHub issue tracker.

## 2. Evidence and limits

- **Source-confirmed** means the control flow or missing check is visible in the reviewed source. It does not mean an exploit was run.
- **Runtime-confirmed** means the behavior was observed on the isolated instance (section 6). AUD-27, AUD-30, AUD-31 (partly), AUD-32, AUD-36, and AUD-28 were observed at runtime. AUD-01–19 remain source-based: their scenarios were not executed.
- **Scenario** describes an input or ordering that exposes the defect. Unless a finding says runtime-confirmed, its outcome is a source-based inference.
- **High** means account/permission compromise, data loss, or a likely failure in a core feature. **Medium** means a narrower access, recovery, cancellation, operational, or quality-gate failure. **Low** means repository hygiene with no direct runtime effect.
- AUD-20–26 come from a follow-up review of framework and repository structure. AUD-27 was reported by the user, traced in source, and then reproduced on the isolated instance. AUD-28–29 come from a review of the platform model. AUD-30–38 come from the runtime tests and the static checks in section 6.
- Existing test references identify coverage to extend. Their presence is not a passing test result. A missing case means it was not found in the reviewed tests, not that every test in the repository was read.
- Dependencies were installed with `bun install --frozen-lockfile` for the test run (`node_modules` is git-ignored). The web app was built for the isolated instance. Root `CONTRIBUTING.md`, required by the repository guidance, is absent in this checkout.
- This is a risk-led audit of the main trust boundaries, not a claim that every source file or possible issue was examined.

## 3. Issue index

| ID | Severity | Issue | Main area |
| --- | --- | --- | --- |
| AUD-01 | High | Invitation acceptance can bypass existing-account MFA | Authentication |
| AUD-02 | High | A stolen session can replace or add login factors | Authentication |
| AUD-03 | High | Teams owner repair assigns a platform admin to shared chats | Migration/access |
| AUD-04 | High | A stale automation update can undo an organization transfer | Tenant integrity |
| AUD-05 | High | MCP redirects bypass the metadata-address block | Network boundary |
| AUD-06 | High | Rollback can continue after archive extraction fails | Recovery/data loss |
| AUD-07 | High | Adding a memory fact can delete a different subject's fact | Data correctness |
| AUD-08 | High | Near-term reminders can expire before the next worker poll | Automation |
| AUD-09 | High | Run creation failure can permanently disable a one-shot | Automation/data integrity |
| AUD-10 | High | Scoped exports hold the full dataset and ZIP in memory | Availability |
| AUD-11 | High, conditional | The updater evaluates an unvalidated rollback value as shell text | Optional updater |
| AUD-12 | Medium | Passkey enrollment leaves earlier sessions active | Authentication |
| AUD-13 | Medium | Password change leaves outstanding reset tokens valid | Account recovery |
| AUD-14 | Medium | ACP settings bypass private-profile management checks | Intra-org access |
| AUD-15 | Medium | Cognito deletion can leave late attachments on disk | Privacy/lifecycle |
| AUD-16 | Medium | Stop does not reach MCP tool requests | Cancellation |
| AUD-17 | Medium | Two workers can execute the same cron occurrence | Automation |
| AUD-18 | Medium | A pipeline hides updater database-count failures | Recovery checks |
| AUD-19 | Medium | Script-only PRs skip unit and quality workflows | CI assurance |
| AUD-20 | Medium | Server, worker and package code is not type-checked in CI | Framework / quality gate |
| AUD-21 | Medium | Core modules are very large; the size gate lets them keep growing | Repository structure |
| AUD-22 | Medium | Bun versions differ across CI jobs and the Docker image | Toolchain |
| AUD-23 | Medium | Committed plugin bundles are not checked against their source | Build integrity |
| AUD-24 | Low | Required `CONTRIBUTING.md` is missing at the repository root | Contributor docs |
| AUD-25 | Low | Generated images and build cache are committed | Repository hygiene |
| AUD-26 | Low | Coverage is report-only, not a gate | Quality gate |
| AUD-27 | Medium | Adding an AI provider fails with "This key is managed by the environment." (runtime-confirmed) | AI Providers settings |
| AUD-28 | Medium | Three platform-admin operations have API routes but no UI | Platform backoffice |
| AUD-29 | Medium | Providers, catalogs, and settings are shared by every organization in an install | Tenancy model |
| AUD-30 | Medium | Anonymous requests write to the database and the security audit log (runtime-confirmed) | Public endpoints |
| AUD-31 | Medium | An unclaimed install can be taken over; `/health` announces it and Host is not checked | First-run setup |
| AUD-32 | Medium | One client can lock out every login behind a proxy without `AIRIN_TRUST_PROXY` (runtime-confirmed) | Rate limiting |
| AUD-33 | Low | Raw upstream error messages are returned to clients | Error handling |
| AUD-34 | Medium | The test suite is red: six failures repeat in isolation | Quality gate |
| AUD-35 | Medium | Lockfiles carry 48 (root) and 12 (Docker runtime) known advisories | Dependencies |
| AUD-36 | Low | `/health`, `/openapi.json`, and `/docs` disclose install details without login | Information disclosure |
| AUD-37 | Low | Demo credentials and demo host checks ship in every build | Configuration |
| AUD-38 | Low | Unused code: an unwired billing module, 4 files, 1 dependency | Lean |

## 4. Must fix

### AUD-01 — Invitation acceptance can bypass MFA

**Severity:** High. MFA means a second login factor, such as an authenticator code or passkey.

- **What this is:** Accepting an invitation can sign an existing user into Airin.
- **Problem and scenario:** `acceptInvite` checks the existing password but not the existing second factor. The public route then creates a browser session. A holder of a pending invite and a stolen password can bypass the normal MFA login path. The pending-enrollment check does not stop an account that already has a factor.
- **Smallest fix:** Require normal authenticated MFA proof for an existing account before membership acceptance and session creation. Keep first-time user setup separate.
- **If skipped:** A valid invitation can become an alternate account-login route, including for a platform admin.
- **Evidence:** `apps/server/src/services/org-service.ts:2193-2281`; `apps/server/src/http/routes/auth.ts:1705-1725`; `apps/server/src/http/shared.ts:173-189`. Compare normal login at `auth.ts:779-858`.
- **Verification to add:** Existing-user acceptance with TOTP and with passkeys must not issue a full session without the required factor. Extend `apps/server/src/services/org-service.test.ts` and auth-route tests.

### AUD-02 — A stolen session can replace or add login factors

**Severity:** High.

- **What this is:** TOTP setup and passkey registration change how an account can sign in.
- **Problem and scenario:** The handlers require a current session and CSRF check, but no fresh proof of an existing login factor. TOTP activation can replace an enabled secret. An attacker with a stolen browser session and its CSRF token can register their own factor; the attacker proves the new factor, not ownership of an old one.
- **Smallest fix:** Require recent password/existing-factor proof before adding or replacing factors on an enrolled account. Keep initial enrollment available for an account with no factor.
- **If skipped:** A temporary session theft can become lasting account access.
- **Evidence:** `apps/server/src/http/routes/auth.ts:1067-1194,1334-1433`; `packages/db/src/adapters/sqlite.ts:2684-2698`.
- **Verification to add:** Replacement of enabled TOTP and registration of an extra passkey must fail without fresh proof. Extend `apps/server/src/http/platform-mfa.test.ts`.

### AUD-03 — Teams chats can inherit a platform admin's identity

**Severity:** High.

- **What this is:** A migration repairs sessions whose owner is missing.
- **Problem and scenario:** The repair excludes Discord, Slack, Telegram, and WhatsApp shared chats, but not Teams. A Teams session with a null/deleted owner is assigned the first platform admin. Rebuilt sessions use the stored owner for access/tool context.
- **Smallest fix:** Exclude Teams from owner repair. Review and repair already-misassigned Teams sessions without guessing a human owner.
- **If skipped:** Shared-channel turns can receive an admin-linked execution identity.
- **Evidence:** `packages/db/src/migrate.ts:177-191`; `apps/server/src/services/session-runtime.ts:322-340`; `apps/server/src/services/agent-service.ts:6760-6774,6894-6908`.
- **Verification to add:** Extend the shared-channel owner case in `packages/db/src/migrate.test.ts:1439-1471` to include Teams and deleted owners.

### AUD-04 — An automation update can undo a tenant transfer

**Severity:** High.

- **What this is:** Moving a profile moves and disables its automations.
- **Problem and scenario:** An automation update reads the old organization, awaits other work, then saves that old snapshot. If a profile transfer commits during the wait, the unconditional upsert writes the old `org_id` back and can restore `enabled: true`. The automation and its profile then disagree about their organization.
- **Smallest fix:** Make the update conditional on the original organization and current version. Check profile ownership in the same atomic operation as the write. A transfer must invalidate stale updates.
- **If skipped:** A concurrent edit can defeat transfer isolation and the transfer's disable action.
- **Evidence:** `apps/server/src/services/automation-service.ts:219-225,299-320`; `packages/db/src/adapters/sqlite.ts:887-897,1393-1398`.
- **Verification to add:** Pause an update after its read, transfer the profile, resume the update, and assert that it cannot move or enable the automation. Sequential transfer coverage is in `apps/server/src/services/profile-service.test.ts:1816-1883`.

### AUD-05 — MCP redirects bypass the metadata-address block

**Severity:** High. MCP is the protocol used to connect external tool servers.

- **What this is:** MCP HTTP requests reject link-local destinations, including cloud metadata addresses.
- **Problem and scenario:** `fetchMcpRemote` validates only the first hostname and then uses automatic redirect handling. An allowed endpoint can redirect to a blocked link-local address. The redirected request is not checked by this helper.
- **Smallest fix:** Follow redirects explicitly with a hop limit and validate every destination. Preserve correct method and credential behavior; do not block legitimate configured local MCP servers.
- **If skipped:** A hostile MCP endpoint can cause a request to a destination that the feature explicitly intends to block. Metadata disclosure depends on the host and metadata service protections.
- **Evidence:** `apps/server/src/services/mcp-fetch.ts:33-42`.
- **Verification to add:** Extend `apps/server/src/services/mcp-fetch.test.ts` with redirects to IPv4/IPv6 link-local addresses and a permitted redirect chain. Existing cases check direct addresses only.

### AUD-06 — Rollback can continue after extraction fails

**Severity:** High. Applies when the optional Compose updater is enabled.

- **What this is:** Rollback stops Airin, clears the data volume, extracts a saved archive, and starts the target version.
- **Problem and scenario:** `rollback()` and `restore()` do not check the data-replacement container's exit status before starting Airin. If the archive is corrupt, missing, or cannot be fully extracted after deletion, the script still continues. Its health check compares the reported version, not the restored contents.
- **Smallest fix:** Validate/stage the archive before deleting live data. Stop on a failed replacement and retain a known-good recovery copy. Report success only after the required data checks succeed.
- **If skipped:** A rollback can start with empty or partial data and can report success if the process returns the target version.
- **Evidence:** `scripts/airin-updater.sh:92-104,177-189`; version-only health check at `:55-65`.
- **Verification to add:** Test a missing archive, corrupt archive, and extraction failure. Each must retain recoverable data and must not produce `done`/successful rollback status.

### AUD-07 — Adding a fact can delete another person's fact

**Severity:** High.

- **What this is:** Approved facts are written into organization memory.
- **Problem and scenario:** The writer removes different facts with at least 65% significant-word overlap. Adding `Customer Bob prefers email` after `Customer Alice prefers email` produces 75% overlap and removes Alice's fact, even though both can be true. Direct additions and proposal approvals use this helper.
- **Smallest fix:** Keep exact deduplication. Delete a different fact only when a person or approved operation names an explicit replacement target.
- **If skipped:** Normal additions silently remove valid knowledge and can change later agent answers.
- **Evidence:** `packages/core/src/soul/org-memory.ts:251-309`; `apps/server/src/services/org-memory-service.ts:306-334,650-699`.
- **Verification to add:** Assert that facts about Alice and Bob both remain. Existing replacement coverage is in `packages/core/src/soul/org-memory.test.ts:66-80`.

### AUD-08 — Near-term reminders can disappear before polling

**Severity:** High.

- **What this is:** The automation worker polls for schedule changes. One-shot reminders have a due time.
- **Problem and scenario:** The default poll interval is five minutes, but the schedulable filter drops one-shots over one minute late. Create a reminder due in one minute just after a poll: the next poll sees it four minutes late and excludes it. Production does not pass a change callback to the automation service.
- **Smallest fix:** Promptly notify the scheduler of changes and retain unclaimed overdue reminders until handled under an explicit missed-run policy. Faster polling alone does not solve outages.
- **If skipped:** The UI can accept a reminder that never runs.
- **Evidence:** `apps/server/src/http/routes/automation-worker-settings.ts:11`; `apps/platform/automation/src/scheduler.ts:65-90`; `packages/core/src/automation-validate.ts:9,46-49`; `apps/server/src/index.ts:337-342`.
- **Verification to add:** Use a controlled clock to create a reminder between polls and assert one eventual run. Existing cutoff tests are in `packages/core/src/automation-validate.test.ts:109-148`.

### AUD-09 — Failed run creation permanently disables a one-shot

**Severity:** High.

- **What this is:** A one-shot is disabled when execution begins so it does not run again.
- **Problem and scenario:** The runner persists `enabled: false` before it inserts the run. If insertion fails or the server exits between the writes, no run exists to resume and the reminder remains disabled.
- **Smallest fix:** Commit the one-shot claim/disable and its run record in one database transaction. On failure, neither write should remain.
- **If skipped:** A transient write failure can permanently lose scheduled work.
- **Evidence:** `apps/server/src/services/automation-runner.ts:125-145`.
- **Verification to add:** Inject run-insert failure for a `runAt` trigger and check both automation and run state. `apps/server/src/services/automation.test.ts:1106-1153,1289-1321` covers related manual-failure and successful one-shot paths, not this ordering.

### AUD-10 — Scoped exports can exceed the install RAM target

**Severity:** High for a large tenant; no measured RSS claim is made.

- **What this is:** Platform admins can export one organization or user.
- **Problem and scenario:** These paths collect file bytes, message histories, and run records before calling synchronous `zipSync`. Organization export also asks for unbounded run history. A tenant with hundreds of megabytes of attachments can keep all source bytes plus archive/response copies in RAM. Unlike the full-platform export, these paths do not stream to a bounded file writer.
- **Smallest fix:** Reuse the file-backed archive approach for scoped exports. Bound entries/bytes, stream data, and page database reads where available.
- **If skipped:** A permitted export can block the event loop or exhaust a 512 MB instance. The exact peak depends on the dataset, compression, and runtime and was not measured.
- **Evidence:** `apps/server/src/services/data-portability.ts:890-1006,1020-1229`; `apps/server/src/http/routes/data-portability.ts:384-410`. Compare full-export streaming at `data-portability.ts:590-835`.
- **Verification to add:** Use a small synthetic dataset to test archive limits and bounded reading, then measure a representative large export once. Existing portability tests should also assert the exported contents remain unchanged.

### AUD-11 — An updater request can become shell code

**Severity:** High, conditional on a writer to the shared update volume. This is not a verified HTTP exploit.

- **What this is:** Airin writes requests to a volume read by an updater with access to the host Docker socket.
- **Problem and scenario:** `rollback()` interpolates its argument into a child `sh -c` command before `prepare()` validates the version. A process that can directly write `/updates/request` can supply shell syntax rather than a release number. The server-side request validator protects normal API use, but not this lower-privilege process boundary.
- **Smallest fix:** Validate action and release syntax at the updater entry point before any use. Do not interpolate request values into shell source; pass them as quoted positional arguments. Constrain filenames selected from the backup volume too.
- **If skipped:** A compromised request-volume writer can execute unintended commands in the updater's helper container. The mounted backup volume is directly exposed; further host impact depends on the command and Docker environment. The updater itself must be treated as privileged.
- **Evidence:** `scripts/airin-updater.sh:177-181,193-204`; `docker-compose.yaml:41-54`. Normal API checks are in `apps/server/src/services/system-status-service.ts:501-535`.
- **Verification to add:** Reject malformed action/version values before any Docker invocation. A harmless injection sentinel in an isolated fake-Docker test must never run.

### AUD-12 — Passkey enrollment leaves old sessions active

**Severity:** Medium.

- **What this is:** Enabling a passkey changes an account from password-only to factor-enrolled.
- **Problem and scenario:** Passkey registration does not revoke other sessions, unlike TOTP enrollment. A password-only session obtained before enrollment remains valid; the pending-MFA check sees the newly registered passkey and treats the account as enrolled.
- **Smallest fix:** Revoke other browser sessions when registration succeeds, matching the TOTP path.
- **If skipped:** Enabling a passkey does not remove a previously stolen session.
- **Evidence:** `apps/server/src/http/routes/auth.ts:1175-1194,1426-1430`; `apps/server/src/http/shared.ts:183-189`.
- **Verification to add:** Enroll a passkey from one session, then require a pre-enrollment session to fail. Extend `apps/server/src/http/platform-mfa.test.ts`.

### AUD-13 — Password changes do not revoke pending reset links

**Severity:** Medium.

- **What this is:** A password change revokes browser sessions; a separate reset-token table holds recovery links.
- **Problem and scenario:** `changePassword` updates the hash and revokes sessions but does not consume outstanding reset tokens. A retained, unexpired reset link can still set another password after the legitimate user changes theirs.
- **Smallest fix:** Invalidate outstanding reset tokens atomically with a password change and session revocation.
- **If skipped:** Someone holding an earlier reset link can regain password control. MFA may still prevent login on enrolled accounts.
- **Evidence:** `apps/server/src/services/org-service.ts:2379-2411`; `packages/db/src/adapters/sqlite.ts:3119-3149`.
- **Verification to add:** Issue a reset token, change the password normally, then assert that the old token cannot be consumed. Extend `apps/server/src/services/org-service.test.ts`.

### AUD-14 — ACP settings bypass private-profile access checks

**Severity:** Medium. ACP connects coding-agent processes to Airin.

- **What this is:** Draft ACP settings become defaults for a profile's next chats.
- **Problem and scenario:** The GET checks active-organization context; the PUT checks ordinary membership. The service checks organization-scoped profile existence, not whether the caller may manage that profile. A member who knows another private profile ID can read/change accepted ACP settings and can cause its agent process to start.
- **Smallest fix:** Use the existing profile-management access check before reading or changing draft settings. Preserve shared-instance read-only rules.
- **If skipped:** Members can alter another owner's agent defaults inside the same organization. No cross-organization exploit was established.
- **Evidence:** `apps/server/src/http/routes/profiles.ts:2137-2160`; `apps/server/src/services/agent-service.ts:3826-3877,6185-6196`.
- **Verification to add:** The owner/admin policy and other-member/private-profile denial must cover both ACP endpoints. Extend `apps/server/src/http/routes/profiles-member-agents.test.ts`.

### AUD-15 — Deleting Cognito can leave late attachments behind

**Severity:** Medium.

- **What this is:** Cognito is an ephemeral chat mode; attachment IDs are tracked in memory for cleanup.
- **Problem and scenario:** Clearing/deleting the chat removes its store entry without stopping and draining an active turn. If a tool finishes and saves an image after cleanup, attachment tracking becomes a silent no-op. The file and row are no longer in the deleted session's cleanup set.
- **Smallest fix:** Coordinate turn cancellation/drain with deletion. A save that completes after termination must delete its own newly persisted attachment.
- **If skipped:** Private image data can remain until the restart sweep rather than being removed when the chat ends.
- **Evidence:** `apps/server/src/services/agent-service.ts:3433-3444,3716-3729,6857-6875`; `apps/server/src/services/ephemeral-session-store.ts:73-91`; `packages/agent/src/chat.ts:1270-1315`.
- **Verification to add:** Hold image generation, delete Cognito, release the tool, and assert that both attachment row and file are absent. Existing completed-generation cleanup coverage is in `apps/server/src/services/agent-service.cognito.test.ts:489-508`.

### AUD-16 — Stop does not cancel MCP requests

**Severity:** Medium.

- **What this is:** A chat's abort signal should stop cooperative tool work.
- **Problem and scenario:** The MCP bridge does not forward `context.signal` through the service to the SDK call. Stopping a turn with a slow MCP tool does not cancel that request; it can continue until completion or its separate timeout.
- **Smallest fix:** Carry the signal through connection setup and SDK request options. Cancellation is best effort; do not claim that a completed remote side effect can be undone.
- **If skipped:** Work and possible external side effects continue after the user presses Stop.
- **Evidence:** `apps/server/src/services/mcp-tool-bridge.ts:68-99`; `apps/server/src/services/mcp-service.ts:560-594`; `apps/server/src/services/mcp-client-manager.ts:259-282`.
- **Verification to add:** A cancellable fake MCP server must observe cancellation. Existing local-tool abort and MCP deadline cases do not cover this path.

### AUD-17 — Duplicate workers can repeat a scheduled action

**Severity:** Medium; requires two automation workers sharing the same instance.

- **What this is:** Automation workers load cron schedules and call the server when they fire.
- **Problem and scenario:** Worker startup does not acquire an exclusive lease. Starting a manual worker alongside PM2 schedules the same occurrence twice. The server's in-process running set blocks overlapping executions only; a second dispatch arriving after the first finishes runs again.
- **Smallest fix:** Acquire the existing heartbeat-store lease before scheduling. If more than one scheduler is intentionally supported, add a durable occurrence claim rather than relying on overlap prevention.
- **If skipped:** Scheduled notifications or remote actions can be duplicated.
- **Evidence:** `apps/platform/automation/src/index.ts:58-70`; `packages/core/src/automation-worker.ts:26-61`; `apps/server/src/services/automation-runner.ts:75-79,157-169`.
- **Verification to add:** Attempt two worker starts and assert one lease holder. Dispatch the same occurrence sequentially if durable deduplication is introduced. Extend `packages/core/src/automation-worker.test.ts`.

### AUD-18 — Database-count failures are hidden by a pipeline

**Severity:** Medium. Applies to the optional updater.

- **What this is:** Row counts are compared before and after an upgrade to detect data loss.
- **Problem and scenario:** `counts()` pipes the database command into `sort`. The script uses `set -u`, not a pipeline failure check. If `docker exec` or the database command fails, successful `sort` can make `BEFORE=$(counts)` appear successful with empty/partial output. The intended failure branch is skipped.
- **Smallest fix:** Capture and check the database command before sorting its output. Do not rely on shell-specific `pipefail` without selecting a compatible shell.
- **If skipped:** An upgrade can proceed without a valid baseline and can falsely pass its row-loss check.
- **Evidence:** `scripts/airin-updater.sh:7,43-51,128-129,164-169`.
- **Verification to add:** Fake a failed `docker exec` and a partial-output database failure. Both must stop the upgrade before data changes.

## 5. Should fix and low priority

### AUD-19 — Script-only changes skip the main CI checks

**Severity:** Medium.

- **What this is:** The unit and quality workflows filter out Markdown/documentation-only changes.
- **Problem and scenario:** Their ignore lists also include `scripts/**`. A PR changing only `scripts/airin-updater.sh` or another executable script triggers neither workflow, despite scripts changing deployment behavior. These exclusions do not distinguish documentation from executable code.
- **Smallest fix:** Remove executable scripts from broad path exclusions. Add a focused shell syntax check and isolated updater behavior tests for the destructive/recovery branches.
- **If skipped:** Upgrade and data-recovery changes can merge without the main quality/test workflows starting. This report did not query branch protection or other external checks.
- **Evidence:** `.github/workflows/unit-tests.yml:9-12`; `.github/workflows/quality.yml:3-6`; executable example `scripts/airin-updater.sh`.
- **Verification to add:** Check workflow selection for a script-only PR and run the scoped updater checks without a real Docker socket or user data.

### AUD-20 — Server and package code is not type-checked in CI

**Severity:** Medium.

- **What this is:** TypeScript checks types only when `tsc` runs. Bun runs and bundles TypeScript by removing types, without checking them.
- **Problem and scenario:** Only `apps/web` runs `tsc --noEmit` (in its `build` script). The server build uses `bun build`, and `bun test` does not type-check. The workflow comment says so. The root `tsconfig.json` is `strict`, but no script or workflow uses it. A wrong argument type in `apps/server`, `apps/platform/*` or `packages/*` can merge if no test reaches that line.
- **Smallest fix:** Add one root `typecheck` script (`tsc -p tsconfig.json` with `include` for server, platform workers and packages). Run it in `quality.yml`. Fix the existing errors once, or set a baseline and then block new ones.
- **If skipped:** Type errors appear at runtime in production paths instead of in review.
- **Evidence:** `apps/web/package.json:6`; `apps/server/package.json:6`; `.github/workflows/unit-tests.yml:88`; `tsconfig.json:1-22`; `package.json:13-45` (no `typecheck` script).
- **Verification to add:** Run the new script in CI and confirm that a deliberate type error in `apps/server` fails it. The current error count is unknown; `tsc` was not run because `node_modules` is absent.

### AUD-21 — Core modules are very large

**Severity:** Medium.

- **What this is:** The pre-commit gate blocks files over 5,000 tokens (bytes ÷ 4).
- **Problem and scenario:** The gate blocks only new files and files that cross the limit in that commit. Files already over it can keep growing. 78 source files are over the limit. The largest: `packages/db/src/adapters/sqlite.ts` (8,301 lines), `apps/server/src/services/agent-service.ts` (7,741), `packages/core/src/contract.ts` (4,045), `apps/server/src/services/plugin-service.ts` (3,877). Many audit findings sit in these files (AUD-01–04, 13–15).
- **Smallest fix:** Split by responsibility when a fix touches one of these files, with contract tests and a clean cutover. Do not do a broad rewrite. Optionally, stop already-large files from growing further.
- **If skipped:** Review quality falls and merge conflicts increase in the files that carry the most risk.
- **Evidence:** `scripts/check-file-size.ts:1-11,64-68`; `.husky/pre-commit`; line counts at the reviewed revision.
- **Verification to add:** Track the line count of these files per release; it should go down, not up.

### AUD-22 — Bun versions differ across CI and Docker

**Severity:** Medium.

- **What this is:** Bun is the runtime, package manager and test runner.
- **Problem and scenario:** Docker and the dependency audit use 1.4.4; unit tests, quality and desktop release use 1.4.0; Knip and the duplication check use 1.3.14; `docs.yml` has no pin. 1.3.14 is below the repository's own rule ("Bun 1.4+"). A test can pass on 1.4.0 and fail on the 1.4.4 runtime that ships.
- **Smallest fix:** Keep one version file (for example `.bun-version`) and read it with `bun-version-file` in every workflow. Keep the Dockerfile tag in step with it.
- **If skipped:** CI does not check the runtime that users run.
- **Evidence:** `Dockerfile:9,41,76`; `.github/workflows/unit-tests.yml:64,140`; `.github/workflows/quality.yml:48,70,97`; `.github/workflows/knip.yml:61`; `.github/workflows/dependency-audit.yml:61`; `.github/workflows/docs.yml:67`; `AGENTS.md:50`.
- **Verification to add:** One grep for `bun-version:` returns a single value, or none when all workflows use the version file.

### AUD-23 — Committed plugin bundles are not checked against source

**Severity:** Medium.

- **What this is:** Plugins ship built files (`ui/app.js`, `actions/*.js`, `workers/server.js`) next to their `src`.
- **Problem and scenario:** Seven built files (about 580 KB) are committed under `packages/plugins/*`. No CI step rebuilds them and compares them with the committed files. A PR can change `src` without rebuilding, or change a bundle by hand. The code that runs is then not the code that was reviewed.
- **Smallest fix:** Add a CI step that builds the plugins and runs `git diff --exit-code` on the bundle paths.
- **If skipped:** Reviewed source and shipped plugin code can differ without anyone noticing.
- **Evidence:** `packages/plugins/{data-view,supermemory,workflows}/{ui,actions,workers}/*.js`; `knip.jsonc` (bundles listed as entries); no matching step in `.github/workflows/`.
- **Verification to add:** Change one plugin `src` file without rebuilding; the new CI step must fail.

### AUD-24 — `CONTRIBUTING.md` is missing

**Severity:** Low.

- **Problem:** `AGENTS.md` says "Read CONTRIBUTING.md first" and links to its sections. Two docs also link to it. The file is not in the repository root; the content exists only in `docs/website/content/docs/contributing.mdx`.
- **Smallest fix:** Restore the root file, or point every link to the `.mdx` page.
- **Evidence:** `AGENTS.md:18,52`; `docs/sprint-backlog-p1.md`; `docs/organization-teams-shared-foundation-plan.md`.

### AUD-25 — Generated files are committed

**Severity:** Low.

- **Problem:** `generated_images/` (6 PNG, 11 MB) and `docs/website/tsconfig.tsbuildinfo` (255 KB) are tracked. No reference to `generated_images/` was found.
- **Smallest fix:** Remove both from the tree and add them to `.gitignore`. History stays large unless rewritten; do not rewrite shared history without maintainer approval.
- **Evidence:** `git ls-files generated_images docs/website/tsconfig.tsbuildinfo`.

### AUD-26 — Coverage is report-only

**Severity:** Low.

- **Problem:** The coverage job runs with `continue-on-error: true`. It reports numbers but blocks nothing. This is a valid choice, but the report must not be read as a coverage guarantee.
- **Smallest fix:** None required. If a minimum is wanted, gate only the changed risky paths instead of a global percentage.
- **Evidence:** `.github/workflows/quality.yml:84`.

### AUD-27 — Adding an AI provider fails with "This key is managed by the environment."

**Severity:** Medium. Reported by the user; cause traced in source; **runtime-confirmed** on the isolated instance (section 6.4).

- **What this is:** In **Settings → AI Providers**, adding a provider runs two requests: create the provider, then save its key (`PUT /v1/providers/:id/secret`).
- **Problem and scenario:** `providerSecretEnvNames` returns two environment variable names for every provider: one for this provider only (`AIRIN_PROVIDER_API_KEY_<ID>`), and one shared by the whole provider type (for example `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_COMPATIBLE_API_KEY`). `setProviderSecret` refuses with 409 when **either** is set in the server process. A `<NAME>_FILE` variable counts too. So when the host sets `OPENAI_API_KEY` (Docker `airin-secrets.env`, PM2 `ecosystem.config.cjs`, the shell, or a `.env` file that Bun loads), every new OpenAI provider is blocked, even one with a different key. All OpenAI-compatible endpoints share one variable, so a second compatible endpoint can never take its own key.
- **What the user sees:** The web form then deletes the provider it just created, so nothing is saved. The error does not name the variable. The add dialog cannot warn before submit, because the key source is known only after the provider exists; the provider card shows "Env OPENAI_API_KEY" only for providers that already exist.
- **Smallest fix:** Make only the provider-specific variable block a typed key. Use the type-wide variable as a fallback when no key is saved, not as an override that blocks saving. Name the variable in the 409 message. **Compatibility:** an existing install where `OPENAI_API_KEY` currently overrides a saved key would change behavior. Keep the current behavior for providers that already use the environment, or document the change in the release notes.
- **If skipped:** Admins cannot run two providers of the same type with different keys on hosts that set the shared variable. To get past the error, they may remove the variable and break the provider that depends on it.
- **Evidence:** `apps/server/src/services/managed-secrets.ts:51-60`; `apps/server/src/services/agent-service.ts:4844-4870` (save check), `4355-4375` (status); `apps/web/src/hooks/use-app-queries.ts:826-850` (create, then delete on failure); `packages/core/src/provider-resolution.ts:95-130`; `packages/core/src/config.ts:1-20` (`_FILE`); `apps/web/src/components/settings/provider-instance-card.tsx:133-135`.
- **Verification to add:** With `OPENAI_API_KEY` set, create a second OpenAI provider and save a different key; the save must succeed and that provider must use its own key. A provider set by `AIRIN_PROVIDER_API_KEY_<ID>` must still refuse a typed key, and the message must name the variable. Extend `apps/server/src/services/agent-service-provider.test.ts`.
- **To check on the affected host:** which of these variables the server process has (`env | grep _API_KEY`, or the container env), and whether the failing provider type matches it.
- **Reproduction (OpenRouter):** the server was started with `OPENROUTER_API_KEY` set to a dummy value. At start it created an OpenRouter provider from the variable, and the add dialog then showed OpenRouter as disabled. After that provider was removed, adding OpenRouter with a typed key and one model showed "This key is managed by the environment." `GET /v1/providers` then returned an empty list: the form had deleted the new provider. The admin cannot get a working OpenRouter provider with their own key while the variable is set.
- **New provider types:** the fix needs no extra step for a new type, as long as the type is in `UserProviderName` and `apiKeyEnvVarForProvider`. The type-wide variable becomes a fallback; the instance variable still blocks. Key storage does not change: typed keys go to `managed_secrets` (scope `global`), encrypted with `AIRIN_SECRETS_KEY`.
- **Scope:** providers belong to the install, not to an organization (AUD-29). A fix here changes behavior for every organization at once.

![AUD-27 key save flow, now and after the fix](./assets/aud27-provider-key-flow.svg)

*Diagram: AUD-27 key save flow, now (left) and after the fix (right), with `OPENROUTER_API_KEY` as the example. Labels are in Indonesian to match the overview. Today either variable blocks the typed key and the form deletes the provider. After the fix only the instance variable blocks; the type-wide variable becomes a fallback when no key is saved.*

### AUD-28 — Three platform-admin operations have API routes but no UI

**Severity:** Medium. Runtime-confirmed for the visible pages; source-confirmed for the missing callers.

- **What this is:** A platform admin manages the whole install. The web app has a **Platform** page (`/platform`) with totals (organizations, users, tokens, estimated cost), a per-organization table, billing trial days, and the waitlist. Creating, editing, and archiving an organization, disabling a member, backup/restore, and plugin releases also have UI.
- **Problem and scenario:** three server routes have no caller in `packages/client` or `apps/web`: `GET /v1/platform/audit-events`, `DELETE /v1/platform/orgs/:orgId/permanent`, and `DELETE /v1/platform/users/:userId`. To review a security event, delete an organization for good, or erase a user, the admin must call the API by hand. The user guide says the same: "Belum ada halaman Audit di sidebar."
- **Smallest fix:** add an audit-log table to the existing Platform page (filters: organization, action; the route already pages by 200), and add the two delete actions to the existing organization and member screens with a typed confirmation. No new page type is needed.
- **If skipped:** incident review is slow, and destructive operations are run with hand-written requests, where a wrong ID is easy.
- **Evidence:** `apps/server/src/http/routes/audit-events.ts:32-85`; `apps/server/src/http/routes/platform-orgs.ts`; `packages/client/src/client-orgs.ts:115-230` (no client method for the three routes); `apps/web/src/pages/PlatformOverviewPage.tsx:30-205`; `apps/web/src/content/user-guide/13-admin-platform.md:57`.
- **Verification to add:** a web test that opens the audit table as a platform admin and gets 403 handling as an organization admin.

### AUD-29 — Providers, catalogs, and settings are shared by every organization in an install

**Severity:** Medium as a product boundary. It is not a bug when one install serves one customer.

- **What this is:** An install has one SQLite database, one `config.ini`, and one service account. Organizations separate data by `org_id`: agents, sessions, memory, files, automations, members, quotas, and Composio. There is no tenant layer above organizations, and one user account can belong to several organizations.
- **Problem and scenario:** AI providers and their keys (`config.ini` plus `managed_secrets` with scope `global`), the `mcp_servers`, `skills`, and `tools` catalogs, `workspace_settings` (vision, transcription, image models), `plugin_releases`, billing settings, the MFA policy, and workers are shared by every organization. Only a platform admin can change providers (`models.ts:2001-2082`). If two customers share one install, customer A cannot use its own OpenAI key or model, provider spending is mixed at the provider level, and one provider change affects both.
- **Smallest fix:** decide the product model first. For one install per customer: document "organization = workspace, not tenant" in the README and sales material. For one install serving several customers: add organization-scoped provider records and keys, with the install-wide provider as a fallback. Do not build this before the decision.
- **If skipped:** the product can be sold as multi-tenant SaaS while keys, models, and catalogs cannot be separated per customer.
- **Evidence:** `packages/db/sql/schema.sql` (30 of 62 tables have no `org_id`; global ones include `users`, `managed_secrets`, `mcp_servers`, `skills`, `tools`, `workspace_settings`, `plugin_releases`, `platform_billing_settings`); `packages/core/src/user-config.ts:317-318` (`config.ini`); `apps/server/src/http/routes/models.ts:2001-2082`.

### AUD-30 — Anonymous requests write to the database and the security audit log

**Severity:** Medium. **Runtime-confirmed.**

- **What this is:** Two public routes serve the marketing landing page: `POST /v1/public/waitlist` and `POST /v1/public/waitlist/laundry-innovation-summit`. They are registered on every install, including self-hosted ones.
- **Problem and scenario:** neither needs a login, CAPTCHA, or its own rate limit; only the general limit of 600 requests per minute per IP applies. The summit route writes each submission into `audit_events`, the append-only security log. In the test, 100 anonymous requests returned `200` in a few seconds, and 100 attacker-written rows (business name, email, WhatsApp) appeared in `GET /v1/platform/audit-events`. With several IPs, an attacker can fill the disk and bury real security events under fake ones.
- **Smallest fix:** move both routes behind a flag that only the marketing deployment enables, or move the landing page out of core. Store summit entries in `waitlist_entries`, not in the audit log. Add these paths to the small auth-route budget.
- **If skipped:** any internet-facing install accepts unlimited anonymous writes, and its audit log cannot be trusted during an incident.
- **Evidence:** `apps/server/src/http/routes/demo-waitlist.ts:76-121`; `apps/server/src/http/public-routes.ts:59-60`; `apps/server/src/http/rate-limit-middleware.ts:14-41` (paths not in `AUTH_PATHS`).
- **Verification to add:** with the flag off, both routes return 404; the audit log accepts rows only from authenticated actions.

### AUD-31 — An unclaimed install can be taken over

**Severity:** Medium. Partly runtime-confirmed.

- **What this is:** Until the first admin exists, `POST /v1/auth/setup` is open to anyone who reaches the port. The first caller becomes platform admin.
- **Problem and scenario:** `GET /health` (no login) returns `userConfigured: false`, so a scanner can find unclaimed installs with one request. The Docker image binds `0.0.0.0` and Compose publishes `4310`. The server also accepts any `Host` header (`Host: rebind.evil.example` returned 200), so for a local or desktop install, a web page that uses DNS rebinding can reach setup before the owner does. The test showed one good control: eight parallel setup requests produced exactly one admin (1×201, 7×409).
- **Smallest fix:** print a one-time setup token to the server log at first start and require it in the setup request, as many self-hosted apps do. Remove `userConfigured` from the public health response, or answer it only on loopback.
- **If skipped:** an install that is started but not configured right away can be claimed by a stranger, who then owns every later secret and organization.
- **Evidence:** `apps/server/src/http/routes/auth.ts:618-700`; `Dockerfile:129` (`AIRIN_HOST=0.0.0.0`); `apps/server/ecosystem.config.cjs:10`; `docker-compose.yaml`.

### AUD-32 — One client can lock out every login behind a proxy

**Severity:** Medium. **Runtime-confirmed** for the per-IP lockout; the proxy case follows from the code.

- **What this is:** credential routes share a budget of 10 requests per minute per client IP. When `AIRIN_TRUST_PROXY` is not `true`, the IP is the socket peer.
- **Problem and scenario:** in the test, 10 wrong passwords from one IP made the 11th and later requests return 429, and the **correct** password was also refused. Behind nginx or Traefik without `AIRIN_TRUST_PROXY=true`, every user has the proxy's IP, so one person sending 10 bad logins per minute blocks all logins, password resets, and invite acceptances. The documentation tells operators to set the flag only for origin handling and does not mention this effect. The opposite case is also risky: with the flag on and the port reachable directly, a client sets `X-Forwarded-For` itself and gets a new budget per request.
- **Smallest fix:** in `deployment-hardening`, state that the flag also sets the rate-limit key. Add a per-account failure budget for `/v1/auth/login`, so password guessing is limited even when IPs rotate, and a shared proxy IP cannot block everyone.
- **If skipped:** a low-cost denial of service against all logins on a common deployment shape.
- **Evidence:** `apps/server/src/http/rate-limit-middleware.ts:20-41,64-83,103-135`; `apps/server/src/http/app.ts:439`; `docs/website/content/docs/deployment-hardening.mdx:109-116`.

### AUD-33 — Raw upstream error messages are returned to clients

**Severity:** Low.

- **Problem:** about 45 handlers return `error instanceof Error ? error.message : String(error)` to the caller, so provider and SaaS errors (URLs, internal IDs, hint text) reach the browser. `auth.ts:77` already hides details when `NODE_ENV=production`; these handlers do not. Most of the routes are platform-admin only, which limits who sees the text. The runtime probes were stopped by schema validation first and did not show a leak.
- **Smallest fix:** route these handlers through one helper that logs the detail and returns a fixed message in production.
- **Evidence:** `apps/server/src/http/routes/models.ts` (e.g. 2012, 2034, 2464), `composio.ts:103,143,165,321`, `agent-marketplace.ts:44,77`.

### AUD-34 — The test suite is red

**Severity:** Medium.

- **Problem and scenario:** `bun run test` ran 5,195 tests in 525 files: 5,159 pass, 16 skip, 20 fail, 10 unhandled errors. Re-running the 13 failing files alone left 6 failures that repeat: a stale CSP assertion (`app-runtime.test.ts:478`; the server now allows more image and frame hosts), export key order in two data-portability tests, `resolveProfileInput` returning `super_airin` (`profiles.test.ts:50`), an `.xls` text expectation (`extract-document-text.test.ts:184`), and a Whisper import timeout. The other 14 passed alone and failed only under load (5-second timeouts). One bash-tool failure came from the test harness environment, not the product.
- **Smallest fix:** update or delete the stale assertions; decide whether the CSP widening is intended (it is a security change: see the frame hosts in the header); raise timeouts only for tests that spawn processes.
- **If skipped:** a red suite hides new regressions, and fixes for AUD-01–19 cannot show a clean result.
- **Evidence:** test log in section 6.5.

### AUD-35 — Lockfiles carry known advisories

**Severity:** Medium (dependency hygiene; reachability is limited).

- **Problem:** `bun audit` reports 48 advisories in the root lockfile (1 critical, 29 high, 16 moderate, 2 low) and 12 in `.docker/runtime-deps` (1 critical, 3 high, 7 moderate, 1 low). Reachability is lower than the count: the critical `cross-spawn` issues affect Windows only; `react-router` SSR and turbo-stream issues do not apply to a client-only SPA; the server uses `tar` only as a stream `Parser` with file-count and size limits, not `extract`. Still reachable in principle: `@hono/node-server` (through the MCP SDK), `dompurify` below 3.5.0 (through mermaid), `protobufjs`, `semver`.
- **Smallest fix:** bump `react-router-dom` to 7.18.5, `tar` to 8, and refresh the transitive packages; keep the existing dependency-audit workflow but make it fail on high and critical advisories in runtime lockfiles.
- **If skipped:** security reviews of the product start with a critical finding in the scan, and reachable issues are hidden among unreachable ones.

### AUD-36 — Public endpoints disclose install details

**Severity:** Low. **Runtime-confirmed.**

- **Problem:** without login, `/health` returns the exact version, the built-in tool list, and whether a user, a provider, and Composio are configured. `/openapi.json` (589 KB) and `/docs` publish all 263 API paths. A version number lets a scanner match known issues to the install.
- **Smallest fix:** keep `/healthz` and `/readyz` public (they return only `{"ok":true}`); require a session for `/health` details and the API reference, or serve them on loopback only.
- **Evidence:** runtime probe in section 6.3.

### AUD-37 — Demo credentials ship in every build

**Severity:** Low.

- **Problem:** `packages/core/src/demo-login.ts` holds `demo@getairin.cloud` / `demo1234` and the demo host. The web bundle includes them and prefills the login form on that host. The server blocks the demo account only from the MFA policy route, by email and host string. A self-hosted install is not affected unless someone creates that account, but the demo restrictions belong to one deployment and live in shared code.
- **Smallest fix:** read the demo host and account from deployment configuration; keep them out of the default bundle.

### AUD-38 — Unused code

**Severity:** Low (lean).

- **Problem:** `apps/server/src/billing/` (DOKU checkout, webhook, signatures, invoice numbers; about 1,600 lines) has no production importer. `knip` also reports 4 unused files (`IntegrationsTabs.tsx` and three laundry-demo tool templates), the unused dependency `@fontsource-variable/inter`, 75 unused exports, and 41 unused types, mostly in the billing module.
- **Smallest fix:** delete the module or wire it in behind a flag when billing ships. Delete the four files and the dependency.
- **If skipped:** CI's `knip` step stays red, and dead payment code must be read and kept safe for nothing.

## 6. Runtime and test verification

### 6.1 Test environment

| Item | Value |
| --- | --- |
| Build | `bun install --frozen-lockfile`, `bun run --cwd apps/web build` |
| Server | `bun run apps/server/src/index.ts` with `NODE_ENV=production`, `AIRIN_PORT=4317`, a temporary `AIRIN_CONFIG_DIR`, a generated `AIRIN_SECRETS_KEY`, update check off |
| Accounts | Platform admin (org A), member (org A), organization admin (org B); all fake `@audit.test` addresses |
| Tools | Python HTTP client for API tests; headless browser for menus and screenshots; local listener on `127.0.0.1:47999` to detect SSRF |
| Not used | Real AI provider keys, channels, external SaaS, user data in `~/.airin`, any remote host |

Result legend: **PASS** means the control held. **FINDING** means the behavior is recorded as an issue above.

<!-- pdf-shots: audit-evidence -->

### 6.2 Access control between organizations and roles

All 28 checks passed (403 or 404 as expected):

| Check | Result |
| --- | --- |
| Member of org A sends `X-Org-Id` of org B; reads org B agent, soul, history, avatar (`?orgId=`) | PASS: 403/404 |
| Admin of org B reads org A agents and members, invites into org A | PASS: 404 |
| Member and organization admin call `/v1/platform/*` (orgs, overview, audit events, waitlist, billing, full export) | PASS: 403 |
| Organization admin creates an AI provider | PASS: 403 |
| Member invites an admin, promotes self to admin, creates an organization | PASS: 403 |
| Path traversal in workspace and artifact reads (`../../config.ini`, `/etc/passwd`) | PASS: 400/403/404 |
| Existence oracle: member reads an existing vs a random profile ID in another org | PASS: both 403 |
| Member opens `/platform`, `/settings/providers`, `/workers`, `/settings/tools` in the browser | PASS: redirected to `/chat` |

### 6.3 Authentication, session, input, and public endpoints

| Check | Result |
| --- | --- |
| Eight parallel `POST /v1/auth/setup` before setup | PASS: one admin (1×201, 7×409) |
| 40 wrong passwords from one IP | 10×401, then 429 from request 11 |
| Correct password right after that | FINDING (AUD-32): 429 |
| Reuse a session cookie after logout | PASS: 401 |
| Other sessions after a password change | PASS: 401 |
| POST without CSRF header, with a forged token, and as `text/plain` from a foreign origin | PASS: 403 |
| Cookies | PASS: `airin_session` HttpOnly, SameSite=Lax (Secure is off only because the test used plain HTTP) |
| Credential storage | PASS: bcrypt `$2b$10$`; invite, session, and CSRF tokens stored as hashes; data files mode `0600` |
| Chat image proxy to loopback, `169.254.169.254`, IPv6, decimal and hex IP forms, `file://` | PASS: 502, listener got 0 requests |
| Agent name `<img src=x onerror=alert(1)>` | PASS: shown as text; no injected element in the DOM |
| Malformed JSON | PASS: 400 without stack trace |
| 100 anonymous summit-waitlist posts | FINDING (AUD-30): 100×200, 100 rows in the audit log |
| `/health`, `/openapi.json`, `/docs` without login | FINDING (AUD-36): 200 with version, tools, setup state, full API map |
| Foreign `Host` header | FINDING (AUD-31): 200 |
| `/metrics`, `/.env`, `/config.ini`, `../` paths | PASS: 404/401 |
| Security headers | PASS: CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`. HSTS is left to the TLS proxy |
| Server log after the tests | PASS: no key, password, or token in the log |

### 6.4 AUD-27 reproduction and the menu walk-through

AUD-27 was reproduced through the UI with `OPENROUTER_API_KEY` set (see the finding). Every menu in Simple and Advanced mode, the seven agent tabs, the integration sections, and the Platform page were opened as platform admin. Seven pages were opened again as a member. Every page loaded without a visible error. The chat answered in offline mode, because no provider key was configured.

<!-- pdf-shots: aud27 -->

<!-- pdf-shots: menu-gallery -->

### 6.5 Test suite and static checks

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `bun run test` | 5,195 tests: 5,159 pass, 16 skip, 20 fail; 6 failures repeat in isolation (AUD-34) |
| Type check | `bunx tsc -p tsconfig.json --noEmit` | Root config has no `include`, so it reports 17,046 errors from files it should not check; server and packages have no working type check (AUD-20) |
| Web type check | `bunx tsc -p apps/web/tsconfig.json --noEmit` | 3 errors, all in `LandingPage.test.tsx`; `src` is clean |
| Lint | `bun run check` | 40 errors, all formatting in the new `docs/assets/*.svg` from this audit; fixed with Biome before delivery |
| Unused code | `bun run knip` | 4 files, 1 dependency, 75 exports, 41 types (AUD-38) |
| Dependencies | `bun audit` (root, Docker runtime) | 48 and 12 advisories (AUD-35) |
| Secret scan | Patterns over tracked files and 3,529 commits of history | PASS: no real secret; every hit is a documented placeholder or test fixture |
| Risky code patterns | `eval`, `new Function`, `Access-Control-Allow-Origin: *`, SQL or shell built from request data | PASS: none found; raw error messages recorded as AUD-33 |

## 7. Existing controls worth keeping

The reviewed source already contains useful controls. These do not cancel the findings above:

- Authentication and organization middleware run before ordinary tenant routes. Sensitive paths use role/resource guards.
- Rate limiting runs before authentication work. Requests have size limits; several tool/provider paths have deadlines.
- Static HTML artifacts use an opaque-origin `allow-scripts` sandbox rather than granting same-origin access.
- Browser API requests are excluded from service-worker response caching. Identity changes clear the React Query cache.
- Stored-chat caching has an idle-eviction limit. Full-platform exports stream file data, and scheduled backup encryption reads in bounded chunks.
- The stock runtime container uses UID `1000`. Build/runtime dependencies have committed lockfiles, and CI includes dependency-audit jobs for root, Docker runtime, and docs lockfiles.
- SQLite foreign keys, scoped adapters, webhook ledgers, archive checks, and migration tests cover important integrity paths.

Section 6 confirms several of these at runtime: CSRF, session revocation on logout and password change, cross-organization isolation, the image-proxy address block, and safe rendering of agent names. The other statements describe inspected code and configuration.

## 8. Accepted boundaries and operational risks

These are documented deployment/product limits, not additional confirmed defects:

| Boundary | Required operator action |
| --- | --- |
| Tools, plugins, stdio MCP, and coding agents run with service-account authority | Do not assign untrusted code in a shared service UID; isolate it separately |
| Docker updater has the Docker socket | Enable only when needed; protect the request/backup volumes and host |
| Compose publishes `4310:4310`; image tag defaults to `latest` without an override | Bind behind trusted ingress, enforce HTTPS/firewall rules, and pin a tested release/digest |
| One server, SQLite, and local files are shared failure domains | Keep off-host backups and test recovery; do not assume multi-node failover |
| No complete per-organization resource/cost quota guarantee | Monitor disk, process-tree RSS, concurrency, and provider spending |
| Public artifact shares are bearer links | Treat the link as a credential and revoke it when no longer needed |
| Updater snapshots use plain `.tar.gz`, unlike encrypted scheduled backups | Protect/encrypt backup storage; retain the separate secrets key securely |
| External providers receive configured prompts/files/tool arguments | Review provider retention, access, region, and egress policy |

Source: [threat model](../THREAT_MODEL.md), [Compose](../docker-compose.yaml), [updater](../scripts/airin-updater.sh), [scheduled backups](../apps/server/src/services/scheduled-backup.ts).

## 9. Remediation order and acceptance

1. **Close account and permission gaps:** AUD-01, AUD-02, AUD-03, AUD-04, AUD-05, AUD-11, AUD-12, AUD-13, AUD-14. Test both allowed and denied paths; review already-persisted ownership and credentials.
2. **Protect durable data and scheduled work:** AUD-06, AUD-07, AUD-08, AUD-09, AUD-18. Use transactions or checked staging at the actual write boundary. Test failure and interleaving cases.
3. **Bound and stop background work:** AUD-10, AUD-15, AUD-16, AUD-17. Verify cleanup, cancellation, single ownership, and bounded export behavior.
4. **Keep checks active:** AUD-19, AUD-20, AUD-22, AUD-23. Add narrow checks for executable scripts, a server/package type check, one Bun version, and a plugin bundle freshness check. Do not require the full app suite to test shell recovery logic.
5. **Fix the AI Providers save rule:** AUD-27. Small, user-visible, and independent of the steps above.
6. **Close the open doors of a public install:** AUD-30 (flag the waitlist routes off), AUD-31 (setup token), AUD-32 (per-account login budget and documentation), AUD-36 (trim public health), AUD-33. Retest with the runtime checks in section 6.3.
7. **Make the checks green:** AUD-34 and AUD-35 before the fixes above are merged, so each fix shows a clean result.
8. **Decide the product model:** AUD-29 (one install per customer, or shared SaaS), then AUD-28 for the backoffice the chosen model needs.
9. **Reduce structure debt while fixing:** AUD-21 when a large file is touched; AUD-24–26, AUD-37, AUD-38 as cleanup.

No fixes are included in this audit. No issue should be marked resolved from this document alone. Re-run the relevant tests after the actual fix and retain the result with the issue.

## 10. Coverage and verification record

| Area | Inspected | Not established |
| --- | --- | --- |
| Product/architecture | README, architecture, manifests, entry points, module boundaries | Complete feature acceptance or roadmap delivery |
| Auth/tenancy | Auth/org middleware, guards, login/MFA/invites/reset, sensitive route access; runtime matrix of 28 cross-org and role checks | Full penetration test, every one of the 263 endpoints, MFA and passkey flows at runtime |
| Agent runtime | Turn/session lifecycle, tools, MCP bridge, attachment cleanup, memory writes, plugin/custom-code boundaries | Live model/provider behavior, hostile process isolation |
| Data | Schema, relevant adapters/migrations, transfer writes, export/restore paths | Every migration on all supported historical databases |
| Background work | Scheduler, runner, worker lifecycle, notification services, selected channel paths | End-to-end Telegram/WhatsApp/Discord/Slack/Teams delivery |
| Frontend | Auth identity changes, query-cache reset, service-worker strategy, artifact frames; every menu opened in the browser as admin and member | Accessibility audit; behavior with a real provider, channel, or plugin |
| Delivery | Dockerfile, Compose, updater, CI/test/dependency workflows | Image build, container execution, host/production configuration |
| Framework / structure | Workspaces, tsconfig and type-check coverage, Bun pins, file-size gate, committed bundles and artifacts; `tsc`, lint, and `knip` run | Bundle drift today |
| AI Providers | Provider create/save flow, secret source rules, settings UI; AUD-27 reproduced with `OPENROUTER_API_KEY` | The environment of the host where the error was reported |
| Tests | Full suite run; failing files run again alone | Coverage percentage |
| Dependencies | Manifests, pins, patches, audit workflow design; `bun audit` on both lockfiles | Supply-chain certification; exploitability of each advisory |
| Secrets | Tracked files and full git history scanned by pattern | Secrets stored outside git (hosts, CI settings) |
| Performance | Static bounds and unbounded data paths | RSS, CPU, throughput, latency, or maximum tenant size |

**Document verification:** local links, source line ranges, finding IDs/counts, and generated PDF text, pages, and screenshots are checked at delivery.

**Verdict:** the runtime tests show that the main tenant and role boundaries hold: no cross-organization read, role escalation, CSRF, SSRF, or stored-XSS path was found. Fix the alternate authentication paths, tenant/owner identity errors, and unsafe recovery writes first (AUD-01–19). For an internet-facing install, close AUD-30–32 next: they are cheap to fix and were confirmed at runtime. Make the suite green (AUD-34) and add the server type check (AUD-20) early, because they protect every later fix.

**Not checked:** live providers and channels, production state, the runtime scenarios of AUD-01–19, MFA and passkey flows, plugins with UI, measured memory and load, accessibility, and every source file.
