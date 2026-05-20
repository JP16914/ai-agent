import { describe, expect, it } from "vitest";
import { validateEnv } from "@/lib/env";

describe("validateEnv", () => {
  it("uses safe defaults for local development", () => {
    const env = validateEnv({});

    expect(env.NODE_ENV).toBe("development");
    expect(env.GITLAB_BASE_URL).toBe("https://gitlab.com");
    expect(env.MONGODB_DB_NAME).toBe("devflow_agent");
    expect(env.AGENT_REQUIRE_WRITE_APPROVAL).toBe(true);
    expect(env.MAX_AGENT_ACTIONS_PER_RUN).toBe(3);
  });

  it("parses explicit safety settings", () => {
    const env = validateEnv({
      NODE_ENV: "test",
      APP_BASE_URL: "http://localhost:3000",
      GITLAB_BASE_URL: "https://gitlab.example.com",
      MAX_AGENT_ACTIONS_PER_RUN: "2",
      AGENT_REQUIRE_WRITE_APPROVAL: "false"
    });

    expect(env.NODE_ENV).toBe("test");
    expect(env.GITLAB_BASE_URL).toBe("https://gitlab.example.com");
    expect(env.MAX_AGENT_ACTIONS_PER_RUN).toBe(2);
    expect(env.AGENT_REQUIRE_WRITE_APPROVAL).toBe(false);
  });

  it("rejects unsafe action limits", () => {
    expect(() =>
      validateEnv({
        MAX_AGENT_ACTIONS_PER_RUN: "99"
      })
    ).toThrow();
  });
});
