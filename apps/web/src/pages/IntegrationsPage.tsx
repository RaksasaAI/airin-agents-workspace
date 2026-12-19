import { Spinner } from "@airin/ui/spinner";
import { cn } from "@airin/ui/utils";
import {
  Link,
  Navigate,
  useMatch,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { CodingAgentsSettingsCard } from "@/components/CodingAgentsSettingsCard";
import { ErrorTrackingSettingsCard } from "@/components/ErrorTrackingSettingsCard";
import { NotificationDestinationsCard } from "@/components/NotificationDestinationsCard";
import { useAuth } from "@/context/use-auth";
import { t } from "@/lib/i18n";
import {
  type IntegrationSectionId,
  integrationSectionPath,
  PAGE_PATHS,
  visibleIntegrationSections,
} from "@/lib/navigation";
import { ConnectorsHubPage } from "@/pages/ConnectorsHubPage";

function resolveSection(value: string | null): IntegrationSectionId {
  if (
    value === "notifications" ||
    value === "composio" ||
    value === "error-tracking" ||
    value === "coding-agents"
  ) {
    return value;
  }

  return "composio";
}

function IntegrationSectionPanel({
  canUseOrgIntegrations,
  section,
}: {
  canUseOrgIntegrations: boolean;
  section: IntegrationSectionId;
}) {
  if (section === "coding-agents") {
    return <CodingAgentsSettingsCard />;
  }

  if (section === "composio") {
    return canUseOrgIntegrations ? <ConnectorsHubPage /> : null;
  }

  if (section === "notifications") {
    return <NotificationDestinationsCard />;
  }

  if (section === "error-tracking") {
    return <ErrorTrackingSettingsCard />;
  }

  return null;
}

export function IntegrationsPage() {
  const [searchParams] = useSearchParams();
  const params = useParams();
  const onConnectors = useMatch(PAGE_PATHS.composio) !== null;
  const section = onConnectors ? "composio" : params.section;
  const { activeOrg, isLoading, user } = useAuth();
  const isPlatformAdmin = user?.isPlatformAdmin === true;

  if (isLoading) {
    return <Spinner className="size-5" />;
  }

  if (!section) {
    if (searchParams.get("section") === "token") {
      return <Navigate replace to="/settings/preferences#local-token" />;
    }

    const target = resolveSection(searchParams.get("section"));
    const remaining = new URLSearchParams(searchParams);
    remaining.delete("section");

    return (
      <Navigate
        replace
        to={`${integrationSectionPath(target)}${remaining.size ? `?${remaining}` : ""}`}
      />
    );
  }

  if (!onConnectors && section === "composio") {
    return <Navigate replace to={integrationSectionPath("composio")} />;
  }

  const selected = visibleIntegrationSections(
    isPlatformAdmin,
    activeOrg?.role
  ).find((item) => item.id === section);

  if (!selected) {
    return <Navigate replace to="/settings" />;
  }

  if (onConnectors) {
    return (
      <IntegrationSectionPanel
        canUseOrgIntegrations={Boolean(activeOrg)}
        section={selected.id}
      />
    );
  }

  return (
    <div className={cn("mx-auto max-w-3xl space-y-6")}>
      <Link
        className="block w-fit text-muted-foreground text-sm hover:text-foreground"
        to="/settings"
      >
        {t("pages.integrations.backToSettings")}
      </Link>
      <h1 className="font-medium text-xl">{selected.label}</h1>
      <IntegrationSectionPanel
        canUseOrgIntegrations={Boolean(activeOrg)}
        section={selected.id}
      />
    </div>
  );
}
