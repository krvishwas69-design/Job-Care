import { describe, expect, it } from "vitest";

import { hasAdminRole } from "@/lib/jobcare-admin";

describe("Job Care administrator access", () => {
  it("allows only the administrator role into the staff workspace", () => {
    expect(hasAdminRole(["admin"])).toBe(true);
    expect(hasAdminRole(["user"])).toBe(false);
    expect(hasAdminRole(["moderator"])).toBe(false);
  });
});