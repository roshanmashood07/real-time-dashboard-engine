import assert from "node:assert/strict";
import { describe, test } from "node:test";

const baseUrl = process.env.TEST_BASE_URL;
const maybeDescribe = baseUrl ? describe : describe.skip;

maybeDescribe("local application smoke checks", () => {
  test("root responds and protected pages enforce auth", async () => {
    const rootResponse = await fetch(`${baseUrl}/`, {
      redirect: "manual"
    });

    assert.ok([200, 307, 308].includes(rootResponse.status));

    const appResponse = await fetch(`${baseUrl}/app`, {
      redirect: "manual"
    });

    assert.ok([302, 307, 308].includes(appResponse.status));
    assert.match(appResponse.headers.get("location") ?? "", /\/login/);
  });

  test("API endpoints reject unauthenticated requests", async () => {
    const responses = await Promise.all([
      fetch(`${baseUrl}/api/dashboard/summary`),
      fetch(`${baseUrl}/api/datasets`),
      fetch(`${baseUrl}/api/datasets/not-real/records`)
    ]);

    assert.deepEqual(
      responses.map((response) => response.status),
      [401, 401, 401]
    );
  });
});
