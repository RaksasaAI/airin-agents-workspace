import type { SqlClient } from "@airin/core/sql";
import type { DatabaseAdapter } from "../../types";
import { notPorted } from "./not-ported";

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

export function createAutomationMethods(_sql: SqlClient): AutomationMethods {
  return notPorted<AutomationMethods>([
    "claimAutomationWebhookDelivery",
    "claimInterruptedAutomationRuns",
    "claimNotificationWebhookDelivery",
    "completeAutomationRunStep",
    "countUnreadAutomationRunsByOrg",
    "deleteAutomation",
    "deleteAutomationWebhookSecret",
    "deleteAutomationWebhookSecretsForUser",
    "deleteNotificationDestination",
    "deleteWorkflow",
    "deleteWorkflowRun",
    "failInterruptedRuns",
    "getActiveAutomationRun",
    "getAutomation",
    "getAutomationRun",
    "getAutomationRunReadThrough",
    "getAutomationWebhookSecret",
    "getNotificationDestination",
    "getWorkflow",
    "getWorkflowRun",
    "insertAutomationRun",
    "insertAutomationRunStep",
    "insertWorkflowRun",
    "insertWorkflowRunStep",
    "listAutomationRunSteps",
    "listAutomationRuns",
    "listAutomationWebhookSecrets",
    "listAutomations",
    "listAutomationsForOrg",
    "listNotificationDestinationsForOrg",
    "listWorkflowRunSteps",
    "listWorkflowRuns",
    "listWorkflowsForOrg",
    "putAutomationWebhookSecret",
    "releaseAutomationWebhookDelivery",
    "updateAutomationRun",
    "updateWorkflowRun",
    "updateWorkflowRunStep",
    "upsertAutomation",
    "upsertAutomationRunReadThrough",
    "upsertNotificationDestination",
    "upsertWorkflow",
  ]);
}
