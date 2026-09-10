// SmartCV Web App Client JavaScript
document.addEventListener("DOMContentLoaded", () => {
  // State Management
  let chatHistory = [];
  let timelineItems = [];
  let activeCategory = "All";
  let searchKeyword = "";
  let isRecording = false;
  let mediaRecorder = null;
  let audioChunks = [];
  let speechRecognition = null;

  // DOM Elements
  const navTabs = document.querySelectorAll(".nav-tab");
  const tabPanels = document.querySelectorAll(".tab-panel");
  const timelineFeed = document.getElementById("timeline-feed");
  const timelineCount = document.getElementById("timeline-count");
  const categoryChips = document.querySelectorAll(".cat-chip");
  const timelineSearch = document.getElementById("timeline-search");

  const micBtn = document.getElementById("mic-btn");
  const recordingStatus = document.getElementById("recording-status");
  const audioWaves = document.getElementById("audio-waves");
  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const chatMessages = document.getElementById("chat-messages");
  const ttsToggle = document.getElementById("tts-toggle");
  const clearChatBtn = document.getElementById("clear-chat");

  const targetRoleInput = document.getElementById("target-role");
  const cvCategoryFilter = document.getElementById("cv-category-filter");
  const cvAchievementSelector = document.getElementById("cv-achievement-selector");
  const generateCvBtn = document.getElementById("generate-cv-btn");
  const cvOutputTextarea = document.getElementById("cv-output-textarea");
  const copyCvBtn = document.getElementById("copy-cv-btn");
  const downloadCvBtn = document.getElementById("download-cv-btn");

  const openAddModalBtn = document.getElementById("open-add-modal");
  const achievementModal = document.getElementById("achievement-modal");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalCancelBtn = document.getElementById("modal-cancel-btn");
  const achievementForm = document.getElementById("achievement-form");
  const themeToggleBtn = document.getElementById("theme-toggle");

  // Tab Navigation
  navTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      navTabs.forEach((t) => t.classList.remove("active"));
      tabPanels.forEach((p) => p.classList.remove("active"));

      tab.classList.add("active");
      const targetPanel = document.getElementById(tab.dataset.tab);
      if (targetPanel) targetPanel.classList.add("active");

      if (tab.dataset.tab === "tab-timeline") {
        fetchTimeline();
      } else if (tab.dataset.tab === "tab-cv") {
        renderCVAchievementSelector();
      }
    });
  });

  // Health Status Check
  async function checkHealth() {
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      if (data.status === "ok") {
        document.getElementById("ollama-status").querySelector(".status-text").textContent = `Ollama: ${data.model}`;
      }
    } catch {
      document.getElementById("ollama-status").querySelector(".status-dot").classList.replace("green", "amber");
      document.getElementById("ollama-status").querySelector(".status-text").textContent = "Ollama Offline";
    }
  }

  // Fetch Timeline Items
  async function fetchTimeline() {
    try {
      const params = new URLSearchParams();
      if (activeCategory && activeCategory !== "All") params.append("category", activeCategory);
      if (searchKeyword.trim()) params.append("search", searchKeyword.trim());

      const res = await fetch(`/api/timeline?${params.toString()}`);
      const data = await res.json();
      timelineItems = data.entries || [];
      renderTimeline();
    } catch (err) {
      console.error("Failed to fetch timeline:", err);
    }
  }

  // Render Timeline Feed
  function renderTimeline() {
    timelineCount.textContent = timelineItems.length;

    if (timelineItems.length === 0) {
      timelineFeed.innerHTML = `
        <div class="card glass text-center" style="padding: 40px;">
          <p style="color: var(--text-muted);">No career achievements found. Use the Voice AI Coach tab or click "+ Log Achievement" to add one!</p>
        </div>
      `;
      return;
    }

    timelineFeed.innerHTML = timelineItems
      .map((item) => {
        const companyRole = [item.company, item.role].filter(Boolean).join(" • ") || "Career Achievement";
        const timeframe = item.timeframe ? `<span class="timeframe-badge">${item.timeframe}</span>` : "";
        const techTags = Array.isArray(item.techStack)
          ? item.techStack.map((t) => `<span class="tech-tag">${escapeHtml(t)}</span>`).join("")
          : "";

        return `
          <div class="card glass timeline-card">
            <div class="timeline-node"></div>
            <div class="card-top">
              <div class="card-title-group">
                <h4>${escapeHtml(companyRole)} ${timeframe}</h4>
                <span class="event-badge">${escapeHtml(item.category || "Performance")}</span>
              </div>
              <div class="card-actions">
                <button class="btn btn-secondary btn-sm" onclick="editItem(${item.id})">✏️ Edit</button>
                <button class="btn btn-secondary btn-sm" onclick="deleteItem(${item.id})">🗑️ Delete</button>
              </div>
            </div>

            <div class="xyz-box">
              🎯 <strong>${escapeHtml(item.refinedSummary)}</strong>
            </div>

            ${item.metrics ? `<div class="metrics-highlight">📊 ${escapeHtml(item.metrics)}</div>` : ""}

            ${techTags ? `<div class="tech-tags">${techTags}</div>` : ""}
          </div>
        `;
      })
      .join("");
  }

  // Filter Categories
  categoryChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      categoryChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeCategory = chip.dataset.category;
      fetchTimeline();
    });
  });

  // Search Bar Input
  let searchTimeout;
  timelineSearch.addEventListener("input", (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      searchKeyword = e.target.value;
      fetchTimeline();
    }, 300);
  });

  // Chat Submission Logic
  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    chatInput.value = "";
    appendChatMessage("user", text);
    chatHistory.push({ role: "user", content: text });

    await sendChatToAgent();
  });

  async function sendChatToAgent() {
    const audioSpeak = ttsToggle.checked;

    // Append loading placeholder
    const loadingId = appendChatMessage("assistant", "Thinking & transcribing...", true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: chatHistory,
          audioSpeak,
        }),
      });

      const data = await res.json();
      removeChatMessage(loadingId);

      if (data.text) {
        appendChatMessage("assistant", data.text);
        chatHistory.push({ role: "assistant", content: data.text });
      }

      // Check if any tool calls were executed (e.g. logAchievement)
      if (data.steps) {
        data.steps.forEach((step) => {
          if (step.toolCalls) {
            step.toolCalls.forEach((tc) => {
              if (tc.toolName === "logAchievement") {
                appendEventBadge(`✅ Achievement Logged: "${tc.args.refinedSummary}"`);
                fetchTimeline(); // Refresh timeline in background
              }
            });
          }
        });
      }
    } catch (err) {
      removeChatMessage(loadingId);
      appendChatMessage("assistant", "⚠️ Error communicating with Ollama agent. Please ensure local server is active.");
      console.error(err);
    }
  }

  function appendChatMessage(role, text, isLoading = false) {
    const msgId = "msg-" + Date.now() + Math.random();
    const msgDiv = document.createElement("div");
    msgDiv.className = `message ${role}`;
    msgDiv.id = msgId;

    const avatar = role === "assistant" ? "🤖" : "👤";
    msgDiv.innerHTML = `
      <div class="msg-avatar">${avatar}</div>
      <div class="msg-content">${escapeHtml(text)}</div>
    `;

    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msgId;
  }

  function removeChatMessage(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function appendEventBadge(text) {
    const badge = document.createElement("div");
    badge.className = "event-badge";
    badge.textContent = text;
    chatMessages.appendChild(badge);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  clearChatBtn.addEventListener("click", () => {
    chatMessages.innerHTML = `
      <div class="message assistant">
        <div class="msg-avatar">🤖</div>
        <div class="msg-content">Dialogue cleared. How can I help you log your work accomplishments?</div>
      </div>
    `;
    chatHistory = [];
  });

  // Voice Speech Recognition & Recording
  if ("SpeechRecognition" in window || "webkitSpeechRecognition" in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    speechRecognition = new SpeechRecognition();
    speechRecognition.continuous = false;
    speechRecognition.interimResults = false;
    speechRecognition.lang = "en-US";

    speechRecognition.onstart = () => {
      isRecording = true;
      micBtn.classList.add("recording");
      audioWaves.classList.add("active");
      recordingStatus.textContent = "Listening... Speak your accomplishment now.";
    };

    speechRecognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (transcript.trim()) {
        chatInput.value = transcript;
        chatForm.dispatchEvent(new Event("submit"));
      }
    };

    speechRecognition.onerror = (e) => {
      console.warn("Speech recognition error:", e);
      stopRecordingUI();
    };

    speechRecognition.onend = () => {
      stopRecordingUI();
    };
  }

  micBtn.addEventListener("click", () => {
    if (isRecording) {
      if (speechRecognition) speechRecognition.stop();
      stopRecordingUI();
    } else {
      if (speechRecognition) {
        speechRecognition.start();
      } else {
        alert("Web Speech API is not supported in this browser. Please type your note in the input box!");
      }
    }
  });

  function stopRecordingUI() {
    isRecording = false;
    micBtn.classList.remove("recording");
    audioWaves.classList.remove("active");
    recordingStatus.textContent = "Click Microphone to Start Speaking";
  }

  // Executive CV Studio Generator
  async function renderCVAchievementSelector() {
    await fetchTimeline();
    if (timelineItems.length === 0) {
      cvAchievementSelector.innerHTML = `<p style="color: var(--text-muted); font-size: 13px;">No timeline entries available.</p>`;
      return;
    }

    cvAchievementSelector.innerHTML = timelineItems
      .map(
        (item) => `
        <label class="cv-item-checkbox">
          <input type="checkbox" class="cv-select-checkbox" value="${item.id}" checked>
          <span><strong>${escapeHtml(item.company || "Project")}</strong>: ${escapeHtml(item.refinedSummary)}</span>
        </label>
      `
      )
      .join("");
  }

  generateCvBtn.addEventListener("click", async () => {
    const targetRole = targetRoleInput.value;
    const category = cvCategoryFilter.value;
    const selectedCheckboxes = document.querySelectorAll(".cv-select-checkbox:checked");
    const selectedIds = Array.from(selectedCheckboxes).map((cb) => parseInt(cb.value, 10));

    try {
      const res = await fetch("/api/generate-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetRole, category, selectedIds }),
      });
      const data = await res.json();
      cvOutputTextarea.value = data.cvMarkdown || "";
    } catch (err) {
      alert("Failed to generate CV markdown.");
    }
  });

  copyCvBtn.addEventListener("click", () => {
    if (!cvOutputTextarea.value) return;
    navigator.clipboard.writeText(cvOutputTextarea.value);
    copyCvBtn.textContent = "✓ Copied!";
    setTimeout(() => (copyCvBtn.textContent = "📋 Copy Markdown"), 2000);
  });

  downloadCvBtn.addEventListener("click", () => {
    if (!cvOutputTextarea.value) return;
    const blob = new Blob([cvOutputTextarea.value], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SmartCV_Executive_Resume.md`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Modal Handlers (Manual Add / Edit)
  openAddModalBtn.addEventListener("click", () => {
    document.getElementById("modal-title").textContent = "Log Career Achievement";
    document.getElementById("entry-id").value = "";
    achievementForm.reset();
    achievementModal.classList.add("active");
  });

  modalCloseBtn.addEventListener("click", closeModal);
  modalCancelBtn.addEventListener("click", closeModal);

  function closeModal() {
    achievementModal.classList.remove("active");
  }

  achievementForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("entry-id").value;
    const company = document.getElementById("modal-company").value;
    const role = document.getElementById("modal-role").value;
    const timeframe = document.getElementById("modal-timeframe").value;
    const category = document.getElementById("modal-category").value;
    const rawNote = document.getElementById("modal-raw-note").value;
    const refinedSummary = document.getElementById("modal-summary").value;
    const metrics = document.getElementById("modal-metrics").value;
    const techStr = document.getElementById("modal-tech").value;

    const techStack = techStr.split(",").map((s) => s.trim()).filter(Boolean);

    const payload = { company, role, timeframe, category, rawNote, refinedSummary, metrics, techStack };

    try {
      if (id) {
        await fetch(`/api/timeline/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch("/api/timeline", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      closeModal();
      fetchTimeline();
    } catch (err) {
      alert("Failed to save achievement.");
    }
  });

  // Global Edit & Delete attached to window
  window.editItem = function (id) {
    const item = timelineItems.find((i) => i.id === id);
    if (!item) return;

    document.getElementById("modal-title").textContent = "Edit Achievement";
    document.getElementById("entry-id").value = item.id;
    document.getElementById("modal-company").value = item.company || "";
    document.getElementById("modal-role").value = item.role || "";
    document.getElementById("modal-timeframe").value = item.timeframe || "";
    document.getElementById("modal-category").value = item.category || "Performance";
    document.getElementById("modal-raw-note").value = item.rawNote || "";
    document.getElementById("modal-summary").value = item.refinedSummary || "";
    document.getElementById("modal-metrics").value = item.metrics || "";
    document.getElementById("modal-tech").value = Array.isArray(item.techStack) ? item.techStack.join(", ") : "";

    achievementModal.classList.add("active");
  };

  window.deleteItem = async function (id) {
    if (!confirm("Are you sure you want to delete this achievement entry?")) return;
    try {
      await fetch(`/api/timeline/${id}`, { method: "DELETE" });
      fetchTimeline();
    } catch (err) {
      alert("Failed to delete entry.");
    }
  };

  // Theme Toggle
  themeToggleBtn.addEventListener("click", () => {
    const currentTheme = document.body.getAttribute("data-theme");
    const newTheme = currentTheme === "light" ? "dark" : "light";
    document.body.setAttribute("data-theme", newTheme);
    themeToggleBtn.textContent = newTheme === "light" ? "☀️" : "🌙";
  });

  // Utility to escape HTML
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Initial Boot
  checkHealth();
  fetchTimeline();
});
