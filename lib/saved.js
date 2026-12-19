// Reading, updating, and persisting saved job IDs.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_SAVED_PATH = new URL("../saved.json", import.meta.url);

function toFilePath(path) {
  return path instanceof URL ? fileURLToPath(path) : path;
}

/** Load saved job IDs from JSON. Returns an empty list if the file does not exist yet. */
export async function loadSavedIds(path = DEFAULT_SAVED_PATH) {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("Saved jobs file must contain a JSON array of job IDs");
    }
    return parsed.filter((id) => typeof id === "string");
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

/** Persist saved job IDs to JSON. */
export async function writeSavedIds(ids, path = DEFAULT_SAVED_PATH) {
  const filePath = toFilePath(path);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(ids, null, 2)}\n`, "utf8");
}

/** Add a job ID without creating duplicates. */
export function addSavedId(ids, jobId) {
  if (ids.includes(jobId)) return [...ids];
  return [...ids, jobId];
}

/** Remove a job ID if present. */
export function removeSavedId(ids, jobId) {
  return ids.filter((id) => id !== jobId);
}

/** Map saved IDs to full job records, skipping IDs no longer in jobs.json. */
export function resolveSavedJobs(jobs, savedIds) {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  return savedIds.map((id) => byId.get(id)).filter(Boolean);
}
