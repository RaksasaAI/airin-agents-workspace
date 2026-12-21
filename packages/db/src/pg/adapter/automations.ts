import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { createAutomationRunMethods } from "./automations-runs";
import { createAutomationWebhookMethods } from "./automations-webhooks";
import { createWorkflowMethods } from "./automations-workflows";

export type AutomationMethods = Pick<
  DatabaseAdapter,
  | "claimAutomationWebhookDelivery"
  | "claimInterruptedAutomationRuns"
  | "claimNotificationWebhookDelivery"
  | "completeAutomationRunStep"
  | "countUnreadAutomationRunsByOrg"
  | "deleteAutomation"
  | "deleteAutomationWebhookSecret"
  | "deleteAutomationWebhookSecretsForUser"
  | "deleteNotificationDestination"
  | "deleteWorkflow"
  | "deleteWorkflowRun"
  | "failInterruptedRuns"
  | "getActiveAutomationRun"
  | "getAutomation"
  | "getAutomationRun"
  | "getAutomationRunReadThrough"
  | "getAutomationWebhookSecret"
  | "getNotificationDestination"
  | "getWorkflow"
  | "getWorkflowRun"
  | "insertAutomationRun"
  | "insertAutomationRunStep"
  | "insertWorkflowRun"
  | "insertWorkflowRunStep"
  | "listAutomationRunSteps"
  | "listAutomationRuns"
  | "listAutomationWebhookSecrets"
  | "listAutomations"
  | "listAutomationsForOrg"
  | "listNotificationDestinationsForOrg"
  | "listWorkflowRunSteps"
  | "listWorkflowRuns"
  | "listWorkflowsForOrg"
  | "putAutomationWebhookSecret"
  | "releaseAutomationWebhookDelivery"
  | "updateAutomationRun"
  | "updateWorkflowRun"
  | "updateWorkflowRunStep"
  | "upsertAutomation"
  | "upsertAutomationRunReadThrough"
  | "upsertNotificationDestination"
  | "upsertWorkflow"
>;

export function createAutomationMethods(sql: SqlClient): AutomationMethods {
  return {
    ...createAutomationRunMethods(sql),
    ...createAutomationWebhookMethods(sql),
    ...createWorkflowMethods(sql),
  };
}
