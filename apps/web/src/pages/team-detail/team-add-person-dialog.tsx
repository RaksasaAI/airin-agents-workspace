import type { OrgRole } from "@airin/core/contract";
import { Button } from "@airin/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@airin/ui/dialog";
import { Input } from "@airin/ui/input";
import { Tabs } from "@base-ui/react/tabs";
import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import {
  OrgMemberInviteForm,
  OrgMemberPicker,
} from "@/components/settings/org-member-dialogs";
import { OrgMemberRoleCards } from "@/components/settings/org-member-role-select";
import {
  useAddOrgMember,
  useInviteOrgMember,
  useParentOrgMembers,
} from "@/hooks/use-org-members";
import { formatError } from "@/lib/client";
import { t } from "@/lib/i18n";
import { queryKeys } from "@/lib/query-keys";

const dialogTabClass =
  "whitespace-nowrap rounded-md px-3 py-1.5 text-center font-medium text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[active]:bg-background data-[active]:text-foreground data-[active]:shadow-sm";

function TeamCreateUserPane({
  onClose,
  onRoleChange,
  orgId,
  parentOrgId,
  role,
}: {
  onClose: () => void;
  onRoleChange: (role: OrgRole) => void;
  orgId: string;
  parentOrgId: string;
  role: OrgRole;
}) {
  const queryClient = useQueryClient();
  const addMutation = useAddOrgMember(orgId);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [credentials, setCredentials] = useState<{
    email: string;
    temporaryPassword: string;
  } | null>(null);

  function handleCreate(event: FormEvent) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!(trimmedName && trimmedEmail)) {
      setError(t("pages.teamDetail.nameEmailRequired"));

      return;
    }

    setError(null);
    addMutation.mutate(
      { email: trimmedEmail, name: trimmedName, phone: "", role },
      {
        onError: (cause) => setError(formatError(cause)),
        onSuccess: (result) => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.organizationOverview(parentOrgId, orgId),
          });

          if (result.temporaryPassword) {
            setCredentials({
              email: result.member.email,
              temporaryPassword: result.temporaryPassword,
            });

            return;
          }

          onClose();
        },
      }
    );
  }

  if (credentials) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground text-sm">
          {t("pages.teamDetail.shareCredentials")}
        </p>
        <p className="text-sm">{credentials.email}</p>
        <code className="block rounded-md border border-border bg-muted/30 px-2 py-1.5 text-xs">
          {credentials.temporaryPassword}
        </code>
        <DialogFooter>
          <Button onClick={onClose} type="button">
            {t("pages.teamDetail.done")}
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleCreate}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            className="mb-1.5 block font-medium text-sm"
            htmlFor="team-create-name"
          >
            {t("pages.teamDetail.name")}
          </label>
          <Input
            className="h-10 rounded-xl"
            id="team-create-name"
            onChange={(event) => setName(event.target.value)}
            placeholder="Jane Doe"
            required
            value={name}
          />
        </div>
        <div>
          <label
            className="mb-1.5 block font-medium text-sm"
            htmlFor="team-create-email"
          >
            {t("pages.teamDetail.email")}
          </label>
          <Input
            className="h-10 rounded-xl"
            id="team-create-email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="jane@example.com"
            required
            type="email"
            value={email}
          />
        </div>
      </div>
      <div>
        <p className="mb-1.5 font-medium text-sm">
          {t("pages.teamDetail.role")}
        </p>
        <OrgMemberRoleCards onChange={onRoleChange} value={role} />
      </div>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {t("pages.teamDetail.cancel")}
        </Button>
        <Button disabled={addMutation.isPending} type="submit">
          {addMutation.isPending
            ? t("pages.teamDetail.creating")
            : t("pages.teamDetail.createUser")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TeamAddPersonDialog({
  orgId,
  parentOrgId,
  open,
  onOpenChange,
}: {
  orgId: string;
  parentOrgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const addMutation = useAddOrgMember(orgId);
  const candidates = useParentOrgMembers(orgId, open);
  const [selected, setSelected] = useState("");
  const [role, setRole] = useState<OrgRole>("member");
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [tab, setTab] = useState<"create" | "invite">("create");
  const [inviteEmail, setInviteEmail] = useState("");
  const inviteMutation = useInviteOrgMember(orgId);

  const noCandidates =
    candidates.isSuccess && candidates.data.members.length === 0;

  const showInvite = inviting || noCandidates;

  function handleInvite(event: FormEvent) {
    event.preventDefault();

    const email = inviteEmail.trim();

    if (!email) {
      setError(t("pages.teamDetail.emailRequired"));

      return;
    }

    setError(null);
    inviteMutation.mutate(
      { email, role },
      {
        onError: (cause) => setError(formatError(cause)),
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.organizationOverview(parentOrgId, orgId),
          });
          handleOpenChange(false);
        },
      }
    );
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setInviting(false);
      setTab("create");
      setInviteEmail("");
      setSelected("");
      setRole("member");
      setError(null);
    }

    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();

    const person = candidates.data?.members.find(
      (member) => member.userId === selected
    );

    if (!person) {
      setError(t("pages.teamDetail.selectPerson"));

      return;
    }

    setError(null);
    addMutation.mutate(
      {
        email: person.email,
        name: person.name?.trim() || person.email,
        phone: "",
        role,
      },
      {
        onError: (cause) => setError(formatError(cause)),
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.organizationOverview(parentOrgId, orgId),
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeys.orgParentMembers(orgId),
          });
          handleOpenChange(false);
        },
      }
    );
  }

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("pages.teamDetail.addPerson")}</DialogTitle>
        </DialogHeader>
        {showInvite && (
          <Tabs.Root
            onValueChange={(value) => {
              setError(null);
              setTab(value === "invite" ? "invite" : "create");
            }}
            value={tab}
          >
            <Tabs.List
              aria-label={t("pages.teamDetail.addPerson")}
              className="grid w-fit auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1"
            >
              <Tabs.Tab className={dialogTabClass} value="create">
                {t("pages.teamDetail.createUser")}
              </Tabs.Tab>
              <Tabs.Tab className={dialogTabClass} value="invite">
                {t("pages.teamDetail.inviteByEmail")}
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.Root>
        )}
        {showInvite && tab === "invite" && (
          <div className="-mx-4 -mb-4 overflow-hidden rounded-b-xl">
            <OrgMemberInviteForm
              formError={error}
              inviteEmail={inviteEmail}
              inviteRole={role}
              onCancel={() => handleOpenChange(false)}
              onInviteEmailChange={setInviteEmail}
              onInviteRoleChange={setRole}
              onSubmit={handleInvite}
              pending={inviteMutation.isPending}
            />
          </div>
        )}
        {showInvite && tab === "create" && (
          <TeamCreateUserPane
            onClose={() => handleOpenChange(false)}
            onRoleChange={setRole}
            orgId={orgId}
            parentOrgId={parentOrgId}
            role={role}
          />
        )}
        {!showInvite && (
          <form className="space-y-4" onSubmit={submit}>
            <OrgMemberPicker
              disabled={addMutation.isPending}
              isLoading={candidates.isLoading}
              members={candidates.data?.members ?? []}
              name="team-person"
              onChange={setSelected}
              value={selected}
            />
            <div>
              <p className="mb-1.5 font-medium text-sm">
                {t("pages.teamDetail.role")}
              </p>
              <OrgMemberRoleCards onChange={setRole} value={role} />
            </div>
            {(error || candidates.isError) && (
              <p className="text-destructive text-sm" role="alert">
                {error ?? formatError(candidates.error)}
              </p>
            )}
            <DialogFooter>
              <Button
                onClick={() => {
                  setError(null);
                  setInviting(true);
                }}
                type="button"
                variant="ghost"
              >
                {t("pages.teamDetail.newUserOrInvite")}
              </Button>
              <Button
                onClick={() => handleOpenChange(false)}
                type="button"
                variant="outline"
              >
                {t("pages.teamDetail.cancel")}
              </Button>
              <Button
                disabled={addMutation.isPending || !selected}
                type="submit"
              >
                {addMutation.isPending
                  ? t("pages.teamDetail.adding")
                  : t("pages.teamDetail.addPerson")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
