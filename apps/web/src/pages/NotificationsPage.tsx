import { Card } from "@airin/ui/card";
import { Spinner } from "@airin/ui/spinner";
import { NotificationList } from "@/components/notifications/notification-list";
import { WebPushToggle } from "@/components/notifications/web-push-toggle";
import { useNotifications } from "@/hooks/use-notifications";
import { t } from "@/lib/i18n";

export function NotificationsPage() {
  const { items, totalCount, isLoading } = useNotifications();

  if (isLoading) {
    return (
      <div className="flex min-h-48 items-center justify-center text-muted-foreground text-sm">
        <Spinner className="size-5" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-4">
      <Card className="min-w-0 overflow-hidden shadow-none">
        {totalCount === 0 ? (
          <p className="py-6 text-center text-muted-foreground text-sm">
            {t("pages.notifications.allCaughtUp")}
          </p>
        ) : (
          <NotificationList items={items} />
        )}
      </Card>
      <Card className="p-2 shadow-none">
        <WebPushToggle />
      </Card>
    </div>
  );
}
