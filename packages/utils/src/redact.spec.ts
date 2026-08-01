import { describe, expect, it } from "vitest";

import { redactSecrets } from "./redact";

describe("redactSecrets", () => {
  it("redacts sensitive keys at any depth", () => {
    const input = {
      email: "nurse@example.com",
      password: "super-secret",
      nested: { refreshToken: "token-value", keep: "visible" },
    };

    const result = redactSecrets(input);

    expect(result.password).toBe("[REDACTED]");
    expect(result.nested.refreshToken).toBe("[REDACTED]");
    expect(result.nested.keep).toBe("visible");
    expect(result.email).toBe("nurse@example.com");
  });

  it("handles arrays and primitives", () => {
    expect(redactSecrets([{ token: "x" }])).toEqual([{ token: "[REDACTED]" }]);
    expect(redactSecrets("plain")).toBe("plain");
    expect(redactSecrets(null)).toBeNull();
  });
});
