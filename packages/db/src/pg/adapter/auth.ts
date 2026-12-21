import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

export type AuthMethods = Pick<
  DatabaseAdapter,
  | "activateUserMfa"
  | "bootstrapInitialSetup"
  | "cancelEmailChangeTokens"
  | "consumeEmailChangeToken"
  | "consumeMfaBackupCode"
  | "consumeMfaTotpStep"
  | "consumePasskeyChallenge"
  | "consumePasswordResetToken"
  | "countHumanUsers"
  | "countUnusedMfaBackupCodes"
  | "countUsers"
  | "createBrowserSession"
  | "createEmailChangeToken"
  | "createMfaBackupCode"
  | "createPasskey"
  | "createPasskeyChallenge"
  | "createPasswordResetToken"
  | "createUser"
  | "deleteMfaBackupCodes"
  | "deleteMfaFailureState"
  | "deletePasskeys"
  | "disableUserUnlessLastAdmin"
  | "enableUser"
  | "eraseUser"
  | "getBrowserSessionBySessionTokenHash"
  | "getMfaFailureState"
  | "getPasskey"
  | "getPasskeyByCredentialId"
  | "getUserByEmail"
  | "getUserById"
  | "getUserContext"
  | "listBrowserSessionsForUser"
  | "listPasskeys"
  | "listPlatformAdminUsers"
  | "listUserOrganizations"
  | "recordMfaFailure"
  | "revokeBrowserSessionBySessionTokenHash"
  | "revokeBrowserSessionForUser"
  | "revokeBrowserSessionsForUser"
  | "revokeBrowserSessionsForUserExcept"
  | "saveMfaFailureState"
  | "setPendingMfaSecret"
  | "setUserContext"
  | "updateBrowserSessionActiveOrgId"
  | "updateBrowserSessionLastUsedAt"
  | "updatePasskeyCounter"
  | "updateUserMfa"
  | "updateUserPassword"
  | "updateUserProfile"
>;

export function createAuthMethods(_sql: SqlClient): AuthMethods {
  return notPorted<AuthMethods>([
    "activateUserMfa",
    "bootstrapInitialSetup",
    "cancelEmailChangeTokens",
    "consumeEmailChangeToken",
    "consumeMfaBackupCode",
    "consumeMfaTotpStep",
    "consumePasskeyChallenge",
    "consumePasswordResetToken",
    "countHumanUsers",
    "countUnusedMfaBackupCodes",
    "countUsers",
    "createBrowserSession",
    "createEmailChangeToken",
    "createMfaBackupCode",
    "createPasskey",
    "createPasskeyChallenge",
    "createPasswordResetToken",
    "createUser",
    "deleteMfaBackupCodes",
    "deleteMfaFailureState",
    "deletePasskeys",
    "disableUserUnlessLastAdmin",
    "enableUser",
    "eraseUser",
    "getBrowserSessionBySessionTokenHash",
    "getMfaFailureState",
    "getPasskey",
    "getPasskeyByCredentialId",
    "getUserByEmail",
    "getUserById",
    "getUserContext",
    "listBrowserSessionsForUser",
    "listPasskeys",
    "listPlatformAdminUsers",
    "listUserOrganizations",
    "recordMfaFailure",
    "revokeBrowserSessionBySessionTokenHash",
    "revokeBrowserSessionForUser",
    "revokeBrowserSessionsForUser",
    "revokeBrowserSessionsForUserExcept",
    "saveMfaFailureState",
    "setPendingMfaSecret",
    "setUserContext",
    "updateBrowserSessionActiveOrgId",
    "updateBrowserSessionLastUsedAt",
    "updatePasskeyCounter",
    "updateUserMfa",
    "updateUserPassword",
    "updateUserProfile",
  ]);
}
