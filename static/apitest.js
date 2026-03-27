document.addEventListener("DOMContentLoaded", () => {
  const spinnerOverlay = document.querySelector(".spinner-overlay");
  const spinnerText = document.querySelector(".spinner-text");
  const toastEl = document.querySelector(".toast");

  let selectedFramework = null;
  let resolvedRepoPath = "";

  function showToast(message, type = "success") {
    toastEl.textContent = message;
    toastEl.className = `toast ${type} show`;
    setTimeout(() => toastEl.classList.remove("show"), 3000);
  }

  function showSpinner(msg) {
    spinnerText.textContent = msg;
    spinnerOverlay.classList.add("active");
  }

  function hideSpinner() {
    spinnerOverlay.classList.remove("active");
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }

  // ── Detect Frameworks ────────────────────────────────
  window.detectFrameworks = async function () {
    const repoPath = document.getElementById("repo-path").value.trim();
    if (!repoPath) return showToast("Please enter a repository path or Git URL.", "error");

    showSpinner("Scanning repository for test frameworks...");

    try {
      const resp = await fetch("/api/apitest/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo_path: repoPath }),
      });

      const data = await resp.json();
      hideSpinner();

      if (!resp.ok) {
        showToast(data.error || "Detection failed.", "error");
        return;
      }

      resolvedRepoPath = data.repo_path;
      renderDetectionResults(data);
    } catch (err) {
      hideSpinner();
      showToast(`Error: ${err.message}`, "error");
    }
  };

  function renderDetectionResults(data) {
    const section = document.getElementById("detect-results");
    document.getElementById("detect-repo-path").textContent = data.repo_path;

    const container = document.getElementById("framework-cards");
    container.innerHTML = "";

    if (data.frameworks.length === 0) {
      container.innerHTML = `
        <div class="fw-empty">
          <p>No test frameworks detected in this repository.</p>
          <p class="fw-empty-hint">You can still enter a custom command below to run tests manually.</p>
        </div>`;
      section.style.display = "block";
      section.scrollIntoView({ behavior: "smooth" });
      showToast("No test frameworks detected.", "error");
      return;
    }

    selectedFramework = data.frameworks[0].name;

    data.frameworks.forEach((fw, idx) => {
      const card = document.createElement("div");
      card.className = `fw-card ${idx === 0 ? "fw-card--selected" : ""}`;
      card.dataset.name = fw.name;
      card.onclick = () => selectFramework(fw.name);

      const confidenceCls = fw.confidence === "high" ? "fw-conf--high"
                          : fw.confidence === "medium" ? "fw-conf--medium"
                          : "fw-conf--low";

      card.innerHTML = `
        <div class="fw-card-top">
          <div class="fw-card-title">${escapeHtml(fw.display_name)}</div>
          <span class="fw-conf ${confidenceCls}">${fw.confidence}</span>
        </div>
        <div class="fw-card-meta">
          <span class="fw-meta-item">${fw.test_file_count} test file(s)</span>
          ${fw.config_file ? `<span class="fw-meta-item">${escapeHtml(fw.config_file)}</span>` : ""}
        </div>
        <div class="fw-card-cmd">
          <code>${escapeHtml(fw.command)}</code>
        </div>
        ${fw.test_files.length > 0 ? `
          <details class="fw-card-files">
            <summary>${fw.test_file_count} file(s) discovered</summary>
            <ul>${fw.test_files.slice(0, 20).map(f => `<li>${escapeHtml(f)}</li>`).join("")}
            ${fw.test_file_count > 20 ? `<li class="fw-more">... and ${fw.test_file_count - 20} more</li>` : ""}</ul>
          </details>` : ""}
      `;
      container.appendChild(card);
    });

    section.style.display = "block";
    section.scrollIntoView({ behavior: "smooth" });
    showToast(`Detected ${data.frameworks.length} framework(s)`);
  }

  window.selectFramework = function (name) {
    selectedFramework = name;
    document.querySelectorAll(".fw-card").forEach((c) => {
      c.classList.toggle("fw-card--selected", c.dataset.name === name);
    });
  };

  // ── Live Log Helpers ──────────────────────────────────
  const logPanel = document.getElementById("live-log-panel");
  const logLines = document.getElementById("live-log-lines");
  const logOutput = document.getElementById("live-log-output");
  const logStatus = document.getElementById("live-log-status");
  let logWrap = true;

  function appendLog(message, level) {
    const line = document.createElement("div");
    line.className = "live-log-line";
    if (level) line.classList.add("live-log-line--" + level);

    const ts = new Date().toLocaleTimeString("en-GB", { hour12: false });
    line.innerHTML = `<span class="log-ts">${ts}</span> ${escapeHtml(message)}`;
    logLines.appendChild(line);
    logOutput.scrollTop = logOutput.scrollHeight;
  }

  window.toggleLogWrap = function () {
    logWrap = !logWrap;
    logOutput.classList.toggle("live-log-output--nowrap", !logWrap);
  };

  window.clearLiveLog = function () {
    logLines.innerHTML = "";
  };

  // ── Run Tests (SSE) ──────────────────────────────────
  window.runTests = function () {
    const repoPath = resolvedRepoPath || document.getElementById("repo-path").value.trim();
    if (!repoPath) return showToast("Please detect frameworks first.", "error");

    const customCmd = document.getElementById("custom-command").value.trim();

    document.getElementById("test-results").style.display = "none";
    logLines.innerHTML = "";
    logStatus.textContent = "Running...";
    logStatus.className = "live-log-status live-log-status--running";
    logPanel.style.display = "block";
    logPanel.scrollIntoView({ behavior: "smooth" });

    const btnRun = document.getElementById("btn-run");
    const btnDetect = document.getElementById("btn-detect");
    btnRun.disabled = true;
    btnDetect.disabled = true;

    appendLog("Connecting to test execution stream...", "info");

    const params = new URLSearchParams({
      repo_path: repoPath,
      ...(selectedFramework && { framework: selectedFramework }),
      ...(customCmd && { command: customCmd }),
    });

    const source = new EventSource(`/api/apitest/stream?${params}`);

    source.addEventListener("log", (e) => {
      const data = JSON.parse(e.data);
      const msg = data.message || JSON.stringify(data);
      appendLog(msg, "info");
    });

    source.addEventListener("output", (e) => {
      const data = JSON.parse(e.data);
      const msg = data.message || JSON.stringify(data);
      const level = msg.includes("FAIL") || msg.includes("ERROR") || msg.includes("error")
        ? "error"
        : msg.includes("PASS") || msg.includes("passed") || msg.includes("ok")
        ? "pass"
        : "";
      appendLog(msg, level);
    });

    source.addEventListener("framework", (e) => {
      const data = JSON.parse(e.data);
      appendLog(`Framework: ${data.display_name} | Command: ${data.command}`, "info");
    });

    source.addEventListener("complete", (e) => {
      const data = JSON.parse(e.data);
      source.close();
      btnRun.disabled = false;
      btnDetect.disabled = false;

      logStatus.textContent = "Completed";
      logStatus.className = "live-log-status live-log-status--done";

      renderResults(data);

      const badge = document.getElementById("status-badge");
      if (data.failed > 0 || data.exit_code !== 0) {
        badge.className = "status-badge error";
        badge.textContent = `${data.failed} test(s) failed`;
      } else {
        badge.className = "status-badge success";
        badge.textContent = `All ${data.total} test(s) passed`;
      }

      showToast(`Tests complete — ${data.passed} passed, ${data.failed} failed`);
    });

    source.addEventListener("error_event", (e) => {
      const data = JSON.parse(e.data);
      appendLog(`ERROR: ${data.message}`, "error");
    });

    source.onerror = () => {
      source.close();
      btnRun.disabled = false;
      btnDetect.disabled = false;
      logStatus.textContent = "Disconnected";
      logStatus.className = "live-log-status live-log-status--error";
      appendLog("Connection to server lost.", "error");
      showToast("Stream connection lost.", "error");
    };
  };

  // ── Render Results ────────────────────────────────────
  function renderResults(data) {
    const section = document.getElementById("test-results");

    document.getElementById("results-framework").textContent = selectedFramework || "—";
    document.getElementById("stat-passed").textContent = data.passed;
    document.getElementById("stat-failed").textContent = data.failed;
    document.getElementById("stat-skipped").textContent = data.skipped;
    document.getElementById("stat-errors").textContent = data.errors;
    document.getElementById("stat-duration").textContent = data.duration_ms;
    document.getElementById("stat-exit-code").textContent = data.exit_code;

    const total = data.total || 1;
    document.getElementById("results-bar-pass").style.width = `${(data.passed / total) * 100}%`;
    document.getElementById("results-bar-fail").style.width = `${(data.failed / total) * 100}%`;
    document.getElementById("results-bar-skip").style.width = `${(data.skipped / total) * 100}%`;

    section.style.display = "block";
    section.scrollIntoView({ behavior: "smooth" });
  }

  // Allow Enter key to trigger detect
  document.getElementById("repo-path").addEventListener("keydown", (e) => {
    if (e.key === "Enter") detectFrameworks();
  });
});
