import { describe, expect, test } from "bun:test";
import { AirinApiError } from "@airin/core";
import { AgentMarketplaceService } from "./agent-marketplace-service";
import type { ProfileService } from "./profile-service";

function profilesStub(
  initial: { id: string; name: string }[] = []
): ProfileService {
  const profiles = [...initial];

  const stub = {
    createProfile: async (
      _orgId: string,
      input: { id?: string; name: string; systemPrompt?: string }
    ) => {
      const profile = {
        id: input.id ?? `profile_${profiles.length + 1}`,
        name: input.name,
        systemPrompt: input.systemPrompt ?? "",
      };

      profiles.push(profile);

      return { profile };
    },
    getProfile: async (_orgId: string, profileId: string) => {
      const profile = profiles.find((entry) => entry.id === profileId);

      if (!profile) {
        throw new Error("missing");
      }

      return { profile };
    },
    listProfiles: async () => ({ profiles }),
    updateProfile: async (
      _orgId: string,
      profileId: string,
      input: { name?: string }
    ) => {
      const profile = profiles.find((entry) => entry.id === profileId);

      if (!profile) {
        throw new Error("missing");
      }

      if (input.name) {
        profile.name = input.name;
      }

      return profile;
    },
  };

  // SAFETY: These tests call only create/get/list/update profile methods.
  return stub as never;
}

describe("AgentMarketplaceService", () => {
  test("lists the core pack with installed flags", async () => {
    const service = new AgentMarketplaceService(
      profilesStub([{ id: "p1", name: "Fajar" }])
    );

    const listed = await service.list("org_1");

    expect(listed.agents).toHaveLength(10);
    expect(listed.agents.find((agent) => agent.id === "sales")?.installed).toBe(
      true
    );
    expect(
      listed.agents.find((agent) => agent.id === "chief-of-staff")?.installed
    ).toBe(false);
  });

  test("renames legacy role titles to person names on list", async () => {
    const service = new AgentMarketplaceService(
      profilesStub([{ id: "p1", name: "Social Media" }])
    );

    const listed = await service.list("org_1");

    expect(
      listed.agents.find((agent) => agent.id === "social-media")?.installed
    ).toBe(true);
    expect(
      listed.agents.find((agent) => agent.id === "social-media")?.name
    ).toBe("Kezia");
  });

  test("install creates a profile from the catalog entry", async () => {
    const service = new AgentMarketplaceService(profilesStub());

    const { profile } = await service.install("org_1", "chief-of-staff", {
      ownerUserId: "user_1",
      sharedWithTeam: true,
    });

    expect(profile.name).toBe("Jovan");
    expect(profile.systemPrompt).toContain("send_to_bot");
  });

  test("install returns the existing profile when already installed", async () => {
    const service = new AgentMarketplaceService(
      profilesStub([{ id: "p1", name: "Chief of Staff" }])
    );

    const { profile } = await service.install("org_1", "chief-of-staff");

    expect(profile.id).toBe("p1");
    expect(profile.name).toBe("Chief of Staff");
  });

  test("install refuses an unknown catalog id", async () => {
    const service = new AgentMarketplaceService(profilesStub());

    await expect(service.install("org_1", "missing")).rejects.toEqual(
      new AirinApiError("Marketplace agent not found.", 404)
    );
  });
});
