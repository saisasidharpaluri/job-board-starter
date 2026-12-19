# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## What I built

Added saved jobs functionality so students can save jobs and come back to them across page reloads and server restarts:

- **`lib/saved.js`**: Helpers for loading/writing saved job IDs from a JSON file (`saved.json`), adding without duplicates, removing, and resolving saved IDs against `jobs.json`.
- **`server.js`**: Added three JSON API endpoints:
  - `GET /api/saved` — returns the list of saved job objects.
  - `POST /api/saved` — accepts `{ "jobId": "..." }`, validates the request and job ID (`400` for bad JSON or missing/invalid `jobId`, `404` for an unknown job ID), prevents duplicates (`201` on new save, `200` if already saved), and persists to `saved.json`.
  - `DELETE /api/saved/:jobId` — removes a saved job (`200`), or returns `404` if it is not saved (`400` on invalid encoding).
- **`public/index.html` and `public/app.js`**: Added a **Saved jobs** section, a **Save** button on each job (changes to disabled **Saved** once saved), a **Remove** button on each saved job, an empty-state message, and an error banner for failed requests.
- **`test/saved.test.js`**: Unit tests for `lib/saved.js` and HTTP integration tests for all `/api/saved` routes using Node's built-in test runner and isolated temporary directories.

## How to run it and the tests

Requires Node 20 or newer, with no packages to install.

```bash
npm start      # starts the server on http://localhost:3000
npm test       # runs all tests in test/ (starter + saved jobs)
```

`saved.json` is created automatically on first save and is listed in `.gitignore`.

## One decision I made and why

I stored only an array of `jobId` strings in `saved.json` and joined them with `jobs.json` on read via `resolveSavedJobs`. That avoids duplicating job details (so stipend/title updates never go stale), keeps the saved file tiny and easy to deduplicate, and gracefully skips any saved ID that is later removed from `jobs.json`.

## What I would do next

- Serialize concurrent writes to `saved.json` (or write via temp file + rename) to prevent race conditions under rapid parallel requests.
- Replace the single shared `saved.json` file with per-user storage/authentication (or a lightweight database like SQLite) so different students have their own lists.
- Add optional notes or application status tags (e.g., Saved, Applied, Interviewing) to saved jobs.
- Add basic browser/DOM tests to cover the Save/Remove button states and reload flow.

## Tool use note

An AI coding assistant (Antigravity) generated the initial implementation of `lib/saved.js`, the `/api/saved` routes in `server.js`, the initial UI updates in `public/index.html` and `public/app.js`, the test suite in `test/saved.test.js`, `.gitignore`, and this README section. I reviewed the code, ran the app locally to verify the Save and Remove flows (and checked that the tests pass), and added a live saved-jobs counter (`Saved jobs (N)`) and an empty search state message (`No jobs match your search.`).
