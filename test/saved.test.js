import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";
import {
  addSavedId,
  loadSavedIds,
  removeSavedId,
  resolveSavedJobs,
  writeSavedIds,
} from "../lib/saved.js";

async function withTempDir(fn) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-test-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function withServer(savedPath, fn) {
  const server = createApp({ savedPath });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

test("addSavedId avoids duplicates and does not mutate input", () => {
  const initial = ["j1"];
  assert.deepEqual(addSavedId(initial, "j2"), ["j1", "j2"]);
  assert.deepEqual(addSavedId(initial, "j1"), ["j1"]);
  assert.deepEqual(initial, ["j1"]);
});

test("removeSavedId removes a matching ID and ignores missing ones", () => {
  const initial = ["j1", "j2"];
  assert.deepEqual(removeSavedId(initial, "j1"), ["j2"]);
  assert.deepEqual(removeSavedId(initial, "j99"), ["j1", "j2"]);
  assert.deepEqual(initial, ["j1", "j2"]);
});

test("resolveSavedJobs preserves order and skips unknown IDs", () => {
  const jobs = [
    { id: "j1", title: "One" },
    { id: "j2", title: "Two" },
  ];
  assert.deepEqual(resolveSavedJobs(jobs, ["j2", "missing", "j1"]), [
    { id: "j2", title: "Two" },
    { id: "j1", title: "One" },
  ]);
});

test("loadSavedIds returns empty list when file is missing and persists writes", async () => {
  await withTempDir(async (dir) => {
    const savedPath = join(dir, "nested", "saved.json");
    assert.deepEqual(await loadSavedIds(savedPath), []);
    await writeSavedIds(["j2", "j5"], savedPath);
    assert.deepEqual(await loadSavedIds(savedPath), ["j2", "j5"]);
  });
});

test("loadSavedIds rejects non-array JSON content", async () => {
  await withTempDir(async (dir) => {
    const savedPath = join(dir, "saved.json");
    await writeFile(savedPath, JSON.stringify({ j1: true }), "utf8");
    await assert.rejects(() => loadSavedIds(savedPath), /JSON array/);
  });
});

test("POST, GET, and DELETE /api/saved persist, deduplicate, and handle errors", async () => {
  await withTempDir(async (dir) => {
    const savedPath = join(dir, "saved.json");

    await withServer(savedPath, async (baseUrl) => {
      // Initially empty
      const emptyRes = await fetch(`${baseUrl}/api/saved`);
      assert.equal(emptyRes.status, 200);
      assert.deepEqual(await emptyRes.json(), []);

      // Save a valid job
      const saveRes = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: "j2" }),
      });
      assert.equal(saveRes.status, 201);
      const savedJob = await saveRes.json();
      assert.equal(savedJob.id, "j2");

      // Saving the same job twice keeps one copy
      const dupRes = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: "j2" }),
      });
      assert.equal(dupRes.status, 200);

      const listAfterSave = await fetch(`${baseUrl}/api/saved`).then((r) => r.json());
      assert.deepEqual(listAfterSave.map((j) => j.id), ["j2"]);

      // Unknown job id returns a clear 404 error
      const unknownRes = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: "does-not-exist" }),
      });
      assert.equal(unknownRes.status, 404);
      const unknownBody = await unknownRes.json();
      assert.match(unknownBody.error, /Unknown job id/);

      // Missing or invalid payloads return 400
      const missingRes = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(missingRes.status, 400);

      const badJsonRes = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not json",
      });
      assert.equal(badJsonRes.status, 400);

      // Removing a job that is not saved returns 404
      const deleteMissingRes = await fetch(`${baseUrl}/api/saved/j1`, { method: "DELETE" });
      assert.equal(deleteMissingRes.status, 404);

      // Invalid URL encoding returns 400
      const badEncodingRes = await fetch(`${baseUrl}/api/saved/%E0%A4%A`, { method: "DELETE" });
      assert.equal(badEncodingRes.status, 400);

      // Existing jobs endpoint still responds normally
      const jobsRes = await fetch(`${baseUrl}/api/jobs?q=remote`);
      assert.equal(jobsRes.status, 200);
      const remoteJobs = await jobsRes.json();
      assert.deepEqual(remoteJobs.map((j) => j.id), ["j1", "j3", "j6", "j8"]);
    });

    // A fresh server instance still sees saved jobs from disk
    await withServer(savedPath, async (baseUrl) => {
      const persisted = await fetch(`${baseUrl}/api/saved`).then((r) => r.json());
      assert.deepEqual(persisted.map((j) => j.id), ["j2"]);

      const deleteRes = await fetch(`${baseUrl}/api/saved/j2`, { method: "DELETE" });
      assert.equal(deleteRes.status, 200);
      assert.deepEqual(await deleteRes.json(), { removed: "j2" });

      const afterDelete = await fetch(`${baseUrl}/api/saved`).then((r) => r.json());
      assert.deepEqual(afterDelete, []);
    });
  });
});
