const jobsList = document.getElementById("jobs");
const savedList = document.getElementById("saved");
const savedEmpty = document.getElementById("saved-empty");
const statusEl = document.getElementById("status");
const search = document.getElementById("search");
const savedHeading = document.getElementById("saved-heading");
const jobsEmpty = document.getElementById("jobs-empty");

let currentJobs = [];
let savedJobs = [];

function formatJob(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function showError(message) {
  if (!message) {
    statusEl.hidden = true;
    statusEl.textContent = "";
    return;
  }
  statusEl.textContent = message;
  statusEl.hidden = false;
}

async function requestJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function createJobRow(job, buttonLabel, onClick, disabled = false) {
  const li = document.createElement("li");
  const text = document.createElement("span");
  text.textContent = formatJob(job);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = buttonLabel;
  button.disabled = disabled;
  button.addEventListener("click", onClick);
  li.append(text, button);
  return li;
}

function renderSaved() {
  savedHeading.textContent = `Saved jobs (${savedJobs.length})`;
  savedList.innerHTML = "";
  savedEmpty.hidden = savedJobs.length > 0;
  for (const job of savedJobs) {
    savedList.append(createJobRow(job, "Remove", () => removeJob(job.id)));
  }
}

function renderJobs() {
  jobsEmpty.hidden = currentJobs.length > 0;
  const savedIds = new Set(savedJobs.map((job) => job.id));
  jobsList.innerHTML = "";
  for (const job of currentJobs) {
    const isSaved = savedIds.has(job.id);
    jobsList.append(
      createJobRow(job, isSaved ? "Saved" : "Save", () => saveJob(job.id), isSaved),
    );
  }
}

async function loadJobs(query = "") {
  currentJobs = await requestJson(`/api/jobs?q=${encodeURIComponent(query)}`);
  renderJobs();
}

async function loadSaved() {
  savedJobs = await requestJson("/api/saved");
  renderSaved();
  renderJobs();
}

async function saveJob(jobId) {
  try {
    showError("");
    await requestJson("/api/saved", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId }),
    });
    await loadSaved();
  } catch (err) {
    showError(err.message);
  }
}

async function removeJob(jobId) {
  try {
    showError("");
    await requestJson(`/api/saved/${encodeURIComponent(jobId)}`, {
      method: "DELETE",
    });
    await loadSaved();
  } catch (err) {
    showError(err.message);
  }
}

search.addEventListener("input", () => {
  loadJobs(search.value).catch((err) => showError(err.message));
});

Promise.all([loadJobs(), loadSaved()]).catch((err) => showError(err.message));
