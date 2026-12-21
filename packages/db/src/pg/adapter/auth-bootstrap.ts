import { LOCAL_CLIENT_USER_ID } from "@airin/core/local-auth";
import type { SqlClient } from "@airin/core/sql";
import type {
  StoredOrganizationRecord,
  StoredOrgMemberRecord,
  StoredUserRecord,
} from "../../types";
import { insertUser } from "./auth-shared";
import { upsertOrganizationRow, upsertOrgMemberRow } from "./orgs-sql";

/**
 * Claims a fresh install: only succeeds while no human user exists. The
 * organization, admin and membership commit together or not at all.
 */
export function bootstrapInitialSetup(
  sql: SqlClient,
  input: {
    member: StoredOrgMemberRecord;
    organization: StoredOrganizationRecord;
    user: StoredUserRecord;
  }
): Promise<boolean> {
  return sql.transaction(async (tx) => {
    // SQLite's BEGIN IMMEDIATE blocked every other writer between the count
    // and the inserts. This lock mode conflicts with itself and with plain
    // inserts into users, so two claims (or a claim and a sign-up) cannot
    // both see zero humans.
    await tx.exec("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");

    const row = await tx.one<{ count: number }>(
      "SELECT COUNT(*) AS count FROM users WHERE id <> $1",
      [LOCAL_CLIENT_USER_ID]
    );

    if ((row?.count ?? 0) > 0) {
      return false;
    }

    await upsertOrganizationRow(tx, input.organization);
    await insertUser(tx, input.user);
    await upsertOrgMemberRow(tx, input.member);

    return true;
  });
}
