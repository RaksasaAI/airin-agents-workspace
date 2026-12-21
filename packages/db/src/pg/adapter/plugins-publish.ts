import { derivePluginToolName } from "@airin/core";
import type { SqlClient } from "@airin/core/sql";
import type {
  PluginPublishResult,
  PublishOrgPluginReleaseInput,
  StoredSkillRecord,
  StoredToolRecord,
} from "../../types";
import { savedRevision, writeOrgPluginState } from "./plugins-state";

const upsertSkillSql = `
  INSERT INTO skills (
    id, name, description, source_path, has_tool, disable_model_invocation, enabled,
    created_by, org_id, plugin_id, plugin_key, created_at, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    source_path = EXCLUDED.source_path,
    has_tool = EXCLUDED.has_tool,
    disable_model_invocation = EXCLUDED.disable_model_invocation,
    enabled = EXCLUDED.enabled,
    created_by = EXCLUDED.created_by,
    org_id = EXCLUDED.org_id,
    plugin_id = EXCLUDED.plugin_id,
    plugin_key = EXCLUDED.plugin_key,
    updated_at = EXCLUDED.updated_at
`;

const upsertToolSql = `
  INSERT INTO tools (
    id, name, description, handler_type, handler_config, org_id, plugin_id,
    plugin_key, created_at, updated_at
  )
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    handler_type = EXCLUDED.handler_type,
    handler_config = EXCLUDED.handler_config,
    org_id = EXCLUDED.org_id,
    plugin_id = EXCLUDED.plugin_id,
    plugin_key = EXCLUDED.plugin_key,
    updated_at = EXCLUDED.updated_at
`;

const fullAccessProfilesSql = `
  SELECT profile_id FROM (
    SELECT profile_tools.profile_id AS profile_id
    FROM profile_tools
    INNER JOIN tools ON tools.id = profile_tools.tool_id
    WHERE tools.org_id = $1 AND tools.plugin_id = $2
    UNION ALL
    SELECT profile_skills.profile_id AS profile_id
    FROM profile_skills
    INNER JOIN skills ON skills.id = profile_skills.skill_id
    WHERE skills.org_id = $1 AND skills.plugin_id = $2
  ) AS assignments
  GROUP BY profile_id
  HAVING COUNT(*) = $3::bigint
`;

type OwnedRow = { id: string; plugin_key: string };

async function findToolNameProblem(
  tx: SqlClient,
  input: PublishOrgPluginReleaseInput
): Promise<PluginPublishResult | null> {
  const seenToolNames = new Set<string>();

  for (const tool of input.contributions.tools) {
    const pluginKey = tool.pluginKey ?? "";
    const derived = derivePluginToolName(input.pluginId, pluginKey);

    if (!derived || derived !== tool.name) {
      return { ok: false, reason: "tool_name_invalid" };
    }

    if (seenToolNames.has(tool.name)) {
      return { ok: false, reason: "tool_name_collision" };
    }

    seenToolNames.add(tool.name);

    const collision = await tx.one(
      `SELECT id FROM tools
       WHERE name = $1 AND org_id = $2
         AND NOT (plugin_id IS NOT DISTINCT FROM $3::text
           AND plugin_key IS NOT DISTINCT FROM $4::text)
       LIMIT 1`,
      [tool.name, input.orgId, input.pluginId, pluginKey]
    );

    if (collision) {
      return { ok: false, reason: "tool_name_collision" };
    }
  }

  return null;
}

async function syncSkills(
  tx: SqlClient,
  input: PublishOrgPluginReleaseInput,
  owned: OwnedRow[],
  fullAccessProfileIds: string[]
): Promise<void> {
  const incomingKeys = new Set(
    input.contributions.skills.map((skill) => skill.pluginKey)
  );

  for (const row of owned) {
    if (!incomingKeys.has(row.plugin_key)) {
      await tx.run("DELETE FROM profile_skills WHERE skill_id = $1", [row.id]);
      await tx.run("DELETE FROM skills WHERE id = $1", [row.id]);
    }
  }

  for (const skill of input.contributions.skills) {
    const id = await upsertOwnedSkill(tx, input, skill);

    if (id.created) {
      for (const profileId of fullAccessProfileIds) {
        await tx.run(
          "INSERT INTO profile_skills (profile_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [profileId, id.id]
        );
      }
    }
  }
}

async function upsertOwnedSkill(
  tx: SqlClient,
  input: PublishOrgPluginReleaseInput,
  skill: StoredSkillRecord
): Promise<{ created: boolean; id: string }> {
  const owned = await tx.one<{ id: string }>(
    "SELECT id FROM skills WHERE org_id = $1 AND plugin_id = $2 AND plugin_key = $3",
    [input.orgId, input.pluginId, skill.pluginKey ?? null]
  );

  const id = owned?.id ?? skill.id;
  await tx.run(upsertSkillSql, [
    id,
    skill.name,
    skill.description,
    skill.sourcePath,
    skill.hasTool ? 1 : 0,
    skill.disableModelInvocation ? 1 : 0,
    skill.enabled ? 1 : 0,
    skill.createdBy,
    input.orgId,
    input.pluginId,
    skill.pluginKey ?? null,
    skill.createdAt,
    skill.updatedAt,
  ]);

  return { created: !owned, id };
}

async function syncTools(
  tx: SqlClient,
  input: PublishOrgPluginReleaseInput,
  owned: OwnedRow[],
  fullAccessProfileIds: string[]
): Promise<void> {
  const incomingKeys = new Set(
    input.contributions.tools.map((tool) => tool.pluginKey)
  );

  for (const row of owned) {
    if (!incomingKeys.has(row.plugin_key)) {
      await tx.run("DELETE FROM profile_tools WHERE tool_id = $1", [row.id]);
      await tx.run("DELETE FROM tools WHERE id = $1", [row.id]);
    }
  }

  for (const tool of input.contributions.tools) {
    const id = await upsertOwnedTool(tx, input, tool);

    if (id.created) {
      for (const profileId of fullAccessProfileIds) {
        await tx.run(
          "INSERT INTO profile_tools (profile_id, tool_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [profileId, id.id]
        );
      }
    }
  }
}

async function upsertOwnedTool(
  tx: SqlClient,
  input: PublishOrgPluginReleaseInput,
  tool: StoredToolRecord
): Promise<{ created: boolean; id: string }> {
  const owned = await tx.one<{ id: string }>(
    "SELECT id FROM tools WHERE org_id = $1 AND plugin_id = $2 AND plugin_key = $3",
    [input.orgId, input.pluginId, tool.pluginKey ?? null]
  );

  const id = owned?.id ?? tool.id;
  await tx.run(upsertToolSql, [
    id,
    tool.name,
    tool.description,
    tool.handlerType,
    JSON.stringify(tool.handlerConfig ?? {}),
    input.orgId,
    input.pluginId,
    tool.pluginKey ?? null,
    tool.createdAt,
    tool.updatedAt,
  ]);

  return { created: !owned, id };
}

export async function publishOrgPluginReleaseTx(
  tx: SqlClient,
  input: PublishOrgPluginReleaseInput
): Promise<PluginPublishResult> {
  const nameProblem = await findToolNameProblem(tx, input);

  if (nameProblem) {
    return nameProblem;
  }

  const stale = await writeOrgPluginState(tx, input);

  if (stale) {
    return stale;
  }

  const ownedSkills = await tx.many<OwnedRow>(
    "SELECT id, plugin_key FROM skills WHERE org_id = $1 AND plugin_id = $2",
    [input.orgId, input.pluginId]
  );

  const ownedTools = await tx.many<OwnedRow>(
    "SELECT id, plugin_key FROM tools WHERE org_id = $1 AND plugin_id = $2",
    [input.orgId, input.pluginId]
  );

  const ownedCount = ownedSkills.length + ownedTools.length;

  // Profiles that held every tool and skill of the previous release keep
  // full access when the new release adds tools or skills.
  const fullAccessProfileIds =
    ownedCount === 0
      ? []
      : (
          await tx.many<{ profile_id: string }>(fullAccessProfilesSql, [
            input.orgId,
            input.pluginId,
            ownedCount,
          ])
        ).map((row) => row.profile_id);

  await syncSkills(tx, input, ownedSkills, fullAccessProfileIds);
  await syncTools(tx, input, ownedTools, fullAccessProfileIds);

  return await savedRevision(
    tx,
    input.orgId,
    input.pluginId,
    "Published plugin state is missing."
  );
}
