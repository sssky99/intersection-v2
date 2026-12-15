import { describe, expect, it } from "vitest";
import { GET, POST } from "./route";
import { GET as received } from "./received/route";

describe("retired joint applications", () => {
  it.each([GET, POST, received])("does not read profiles or send invitations", async handler => {
    const response = await handler();
    expect(response.status).toBe(410);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: expect.stringContaining("종료") });
  });
});
