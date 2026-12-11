/**
 * BCETD Chat Client — Browser-side logic
 */

const CHAT_API = "/api/chat";
const SESSION_RESET_API = "/api/session/reset";
const FEEDBACK_API = "/api/feedback";
const REQUEST_TIMEOUT = 30000;

let isWaiting = false;

const chatInner = document.getElementById("chat-inner");
const chatContainer = document.getElementById("chat-container");
const queryInput = document.getElementById("query-input");
const sendBtn = document.getElementById("send-btn");
const typingIndicator = document.getElementById("typing-indicator");
const welcomeScreen = document.getElementById("welcome-screen");
const charCountEl = document.getElementById("char-count");

const ICON_LINK = '<svg class="source-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9 2h5v5h-1V3.707L7.354 9.354l-.708-.708L12.293 3H9V2z"/><path d="M3 4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V8h1v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5v1H3z"/></svg>';
const ICON_FILE = '<svg class="source-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 0h5.293A1 1 0 0 1 10 .293L13.707 4a1 1 0 0 1 .293.707V14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2zm5.5 1.5v2a1 1 0 0 0 1 1h2L9.5 1.5z"/></svg>';
const ICON_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';
const ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const ICON_THUMB_UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-6 0v4M5 9h14l-1 12H6L5 9z"/></svg>';
const ICON_THUMB_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 15v4a3 3 0 0 0 6 0v-4M19 15H5l1-12h12l1 12z"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
const ICON_REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>';
const ICON_SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15 8 22 9 17 14 18 21 12 17 6 21 7 14 2 9 9 8 12 2"/></svg>';

marked.setOptions({ breaks: true, gfm: true });

/* ── Storage keys ────────────────────────────────────────────── */

const HISTORY_KEY = "bcetd_chat_history";
const ARCHIVES_KEY = "bcetd_chat_archives";
const EVICTED_KEY = "bcetd_chat_evicted_fingerprints";
const FEEDBACK_KEY = "bcetd_chat_feedback";
const THEME_KEY = "bcetd_theme";
const MAX_HISTORY = 50;
const MAX_ARCHIVES = 20;
const MAX_EVICTED = 100;

/* ── Theme toggle ────────────────────────────────────────────── */

function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute("data-theme") || "light";
  const next = current === "light" ? "dark" : "light";

  html.setAttribute("data-theme", next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (e) {}

  // Visual feedback on toggle button
  const btn = document.querySelector(".btn-theme");
  if (btn) {
    btn.classList.remove("pulsing");
    void btn.offsetWidth; // force reflow to restart animation
    btn.classList.add("pulsing");
  }

  showToast(next === "light" ? "Temă: Lumina zilei" : "Temă: Noapte", "info", 1500);
}

/* ── History (current conversation) ─────────────────────────── */

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function saveHistory(messages) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-MAX_HISTORY)));
  } catch (e) {}
}

function appendToHistory(role, text, extra = {}) {
  const history = loadHistory();
  const msgId = "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  history.push({
    id: msgId,
    role, text,
    sources: extra.sources || [],
    rejected: !!extra.rejected,
    fallback: !!extra.fallback,
    error: !!extra.error,
    timestamp: Date.now()
  });
  saveHistory(history);
  return msgId;
}

function clearStoredHistory() {
  try { localStorage.removeItem(HISTORY_KEY); } catch (e) {}
}

function restoreHistory() {
  const history = loadHistory();
  if (!history.length) return;
  history.forEach(msg => {
    addMessage(msg.text, msg.role, {
      sources: msg.sources || [],
      rejected: msg.rejected,
      fallback: msg.fallback,
      error: msg.error,
      timestamp: msg.timestamp,
      msgId: msg.id,
    });
  });
}

/* ── Archives ────────────────────────────────────────────────── */

function loadArchives() {
  try {
    const raw = localStorage.getItem(ARCHIVES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function saveArchives(archives) {
  try {
    localStorage.setItem(ARCHIVES_KEY, JSON.stringify(archives.slice(0, MAX_ARCHIVES)));
  } catch (e) {}
}

/* ── Evicted fingerprints (deleted by user) ──────────────────── */

function loadEvictedFingerprints() {
  try {
    const raw = localStorage.getItem(EVICTED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function saveEvictedFingerprints(list) {
  try {
    localStorage.setItem(EVICTED_KEY, JSON.stringify(list.slice(0, MAX_EVICTED)));
  } catch (e) {}
}

function addEvictedFingerprint(fp) {
  if (!fp) return;
  const list = loadEvictedFingerprints();
  if (!list.includes(fp)) {
    list.unshift(fp);
    saveEvictedFingerprints(list);
  }
}

function isFingerprintEvicted(fp) {
  if (!fp) return false;
  return loadEvictedFingerprints().includes(fp);
}

/* ── Feedback (thumbs up/down) ───────────────────────────────── */

function loadFeedback() {
  try {
    const raw = localStorage.getItem(FEEDBACK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}

function saveFeedback(map) {
  try {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(map));
  } catch (e) {}
}

function setFeedback(msgId, value) {
  const map = loadFeedback();
  if (map[msgId] === value) {
    delete map[msgId];
  } else {
    map[msgId] = value;
  }
  saveFeedback(map);
  return map[msgId];
}

function getFeedback(msgId) {
  if (!msgId) return null;
  return loadFeedback()[msgId] || null;
}

async function sendFeedback(msgId, value, button) {
  const newState = setFeedback(msgId, value);

  const actions = button.closest(".msg-actions");
  if (actions) {
    actions.querySelectorAll(".msg-action-btn[data-feedback]").forEach(b => {
      b.classList.remove("active-up", "active-down");
    });
    if (newState === "up") {
      button.classList.add("active-up");
      showToast("Mulțumim pentru feedback!", "success");
    } else if (newState === "down") {
      button.classList.add("active-down");
      showToast("Feedback înregistrat. Vom îmbunătăți răspunsurile.", "info");
    }
  }

  try {
    await fetch(FEEDBACK_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msg_id: msgId,
        value: newState || "neutral",
        timestamp: Date.now()
      })
    });
  } catch (e) {}
}

/* ── Fingerprint + archive logic ─────────────────────────────── */

function computeFingerprint(messages) {
  if (!messages || messages.length === 0) return null;
  const first = messages[0];
  const last = messages[messages.length - 1];
  return [
    messages.length,
    (first.text || "").slice(0, 100),
    (last.text || "").slice(0, 100)
  ].join("|");
}

function archiveCurrentConversation() {
  const current = loadHistory();
  if (current.length === 0) return;

  const fingerprint = computeFingerprint(current);
  if (!fingerprint) return;

  if (isFingerprintEvicted(fingerprint)) return;

  const archives = loadArchives();
  if (archives.some(a => a.fingerprint === fingerprint)) return;

  const firstUserMsg = current.find(m => m.role === "user");
  const preview = firstUserMsg ? firstUserMsg.text : "(conversație fără mesaje user)";

  archives.unshift({
    id: "arch_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    created_at: Date.now(),
    preview: preview,
    message_count: current.length,
    fingerprint: fingerprint,
    messages: current
  });
  saveArchives(archives);
}

function deleteArchive(archiveId) {
  const archives = loadArchives();
  const target = archives.find(a => a.id === archiveId);
  if (!target) return;

  const remaining = archives.filter(a => a.id !== archiveId);
  saveArchives(remaining);

  if (target.fingerprint) {
    addEvictedFingerprint(target.fingerprint);
  }

  const current = loadHistory();
  if (current.length > 0) {
    const currentFp = computeFingerprint(current);
    if (currentFp === target.fingerprint) {
      clearStoredHistory();
      chatInner.querySelectorAll(".message").forEach(m => m.remove());
      if (welcomeScreen) welcomeScreen.style.display = "";
    }
  }

  renderSidebar();
}

function restoreArchive(archiveId) {
  const archives = loadArchives();
  const archive = archives.find(a => a.id === archiveId);
  if (!archive) return;

  const current = loadHistory();
  if (current.length > 0) {
    archiveCurrentConversation();
  }

  chatInner.querySelectorAll(".message").forEach(m => m.remove());
  if (welcomeScreen) welcomeScreen.style.display = "none";

  saveHistory(archive.messages);

  archive.messages.forEach(msg => {
    addMessage(msg.text, msg.role, {
      sources: msg.sources || [],
      rejected: msg.rejected,
      fallback: msg.fallback,
      error: msg.error,
      timestamp: msg.timestamp,
      msgId: msg.id,
    });
  });

  toggleSidebar(false);
  renderSidebar();
}

function deduplicateArchives() {
  const archives = loadArchives();
  const seen = new Set();
  const unique = [];

  for (const a of archives) {
    const fp = a.fingerprint || computeFingerprint(a.messages);
    if (fp && !seen.has(fp)) {
      seen.add(fp);
      if (!a.fingerprint) a.fingerprint = fp;
      unique.push(a);
    }
  }

  if (unique.length !== archives.length) {
    saveArchives(unique);
  }
}

/* ── Sidebar UI ──────────────────────────────────────────────── */

function formatDate(timestamp) {
  const d = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const isToday = d.toDateString() === today.toDateString();
  const isYesterday = d.toDateString() === yesterday.toDateString();
  const time = d.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });

  if (isToday) return "Astăzi · " + time;
  if (isYesterday) return "Ieri · " + time;
  return d.toLocaleDateString("ro-RO", { day: "2-digit", month: "short" }) + " · " + time;
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return "";
  const diff = Date.now() - timestamp;
  if (diff < 60000) return "Acum";
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min în urmă`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} h în urmă`;
  const d = new Date(timestamp);
  return d.toLocaleString("ro-RO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function renderSidebar(filterQuery = "") {
  const list = document.getElementById("sidebar-list");
  const badge = document.getElementById("sidebar-badge");
  if (!list) return;

  const archives = loadArchives();

  if (badge) {
    if (archives.length > 0) {
      badge.textContent = archives.length;
      badge.style.display = "flex";
    } else {
      badge.style.display = "none";
    }
  }

  if (archives.length === 0) {
    list.innerHTML = '<div class="sidebar-empty">Niciun chat salvat încă.</div>';
    return;
  }

  const q = (filterQuery || "").toLowerCase().trim();

  const items = archives.map(a => {
    const previewEscaped = escapeHtml(a.preview);
    const dateStr = formatDate(a.created_at);

    let matches = true;
    if (q.length > 0) {
      const inPreview = (a.preview || "").toLowerCase().includes(q);
      const inMessages = a.messages.some(m => (m.text || "").toLowerCase().includes(q));
      matches = inPreview || inMessages;
    }

    return {
      html: `
        <div class="sidebar-item ${matches ? "" : "hidden"}" data-id="${a.id}" onclick="restoreArchive('${a.id}')">
          <div class="sidebar-item-meta">
            <span class="sidebar-item-date">${dateStr}</span>
            <span class="sidebar-item-count">${a.message_count} msg</span>
          </div>
          <div class="sidebar-item-preview">${previewEscaped}</div>
          <button class="sidebar-item-delete" onclick="event.stopPropagation(); confirmDeleteArchive('${a.id}')" title="Șterge" aria-label="Șterge conversație">
            ${ICON_TRASH}
          </button>
        </div>
      `,
      matches
    };
  });

  list.innerHTML = items.map(i => i.html).join("");

  if (q.length > 0 && items.every(i => !i.matches)) {
    list.innerHTML += '<div class="sidebar-empty">Nu am găsit rezultate pentru „' + escapeHtml(filterQuery) + '"</div>';
  }
}

function filterArchives(query) {
  renderSidebar(query);
}

function confirmDeleteArchive(archiveId) {
  if (confirm("Ștergi această conversație salvată?")) {
    deleteArchive(archiveId);
  }
}

function toggleSidebar(force) {
  const sidebar = document.getElementById("history-sidebar");
  if (!sidebar) return;

  const shouldOpen = force !== undefined ? force : !sidebar.classList.contains("open");

  if (shouldOpen) {
    sidebar.classList.add("open");
    ensureBackdrop().classList.add("visible");
    renderSidebar();
    setTimeout(() => {
      const searchInput = document.getElementById("sidebar-search-input");
      if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
      }
    }, 100);
  } else {
    sidebar.classList.remove("open");
    const bd = document.querySelector(".sidebar-backdrop");
    if (bd) bd.classList.remove("visible");
  }
}

function ensureBackdrop() {
  let bd = document.querySelector(".sidebar-backdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.className = "sidebar-backdrop";
    bd.onclick = () => toggleSidebar(false);
    document.body.appendChild(bd);
  }
  return bd;
}

/* ── Export conversation ─────────────────────────────────────── */

function exportConversation() {
  const history = loadHistory();
  if (history.length === 0) {
    showToast("Nu există conversație de exportat.", "info");
    return;
  }

  const lines = [];
  lines.push("════════════════════════════════════════════════════════");
  lines.push("  CONVERSAȚIE — ULBS Asistent Academic (BCETD)");
  lines.push("  Exportată: " + new Date().toLocaleString("ro-RO"));
  lines.push("════════════════════════════════════════════════════════");
  lines.push("");

  history.forEach((msg, i) => {
    const role = msg.role === "user" ? "TU" : "ASISTENT ULBS";
    const time = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString("ro-RO") : "";
    lines.push(`[${role}] ${time}`);
    lines.push(msg.text);

    if (msg.sources && msg.sources.length > 0) {
      lines.push("");
      lines.push("Surse citate:");
      msg.sources.forEach(s => {
        const label = (typeof s === "object") ? (s.label || s.url || "") : s;
        const url = (typeof s === "object" && s.url) ? ` (${s.url})` : "";
        lines.push("  - " + label + url);
      });
    }

    lines.push("");
    if (i < history.length - 1) {
      lines.push("────────────────────────────────────────────────────────");
      lines.push("");
    }
  });

  lines.push("");
  lines.push("════════════════════════════════════════════════════════");
  lines.push("  Universitatea Lucian Blaga din Sibiu");
  lines.push("  Facultatea de Inginerie");
  lines.push("════════════════════════════════════════════════════════");

  const content = lines.join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const filename = `conversatie-ulbs-${new Date().toISOString().slice(0, 10)}.txt`;
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast("Conversație exportată: " + filename, "success");
}

/* ── Toast notifications ─────────────────────────────────────── */

function showToast(message, type = "info", duration = 2500) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = "toast " + type;
  const icon = type === "success" ? ICON_CHECK : '';
  toast.innerHTML = icon + '<span>' + escapeHtml(message) + '</span>';

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("fade-out");
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/* ── Copy to clipboard ───────────────────────────────────────── */

function copyMessageText(text, button) {
  if (!navigator.clipboard) {
    showToast("Browser-ul nu suportă copierea automată.", "info");
    return;
  }
  navigator.clipboard.writeText(text).then(() => {
    showToast("Răspuns copiat în clipboard!", "success");
  }).catch(() => {
    showToast("Nu am putut copia răspunsul.", "info");
  });
}

/* ══════════════════════════════════════════════════════════════
   FEATURE 6 — Contextual suggestions based on conversation
   ══════════════════════════════════════════════════════════════ */

/**
 * Keyword-to-followup map.
 * For each topic the user has touched in the current conversation,
 * we suggest related follow-up questions.
 */
const CONTEXTUAL_TOPICS = [
  {
    keywords: ["master", "specializare", "acs", "ies", "icai", "aaie", "embedded"],
    label: "MASTER",
    suggestions: [
      "Care sunt tutorii pentru anul I de Master?",
      "Care sunt taxele de studii master?",
      "Când începe sesiunea de înscriere master?"
    ]
  },
  {
    keywords: ["tutor", "tutori", "indrumator", "îndrumător"],
    label: "TUTORI",
    suggestions: [
      "Care sunt decanii de an?",
      "Cum contactez tutorele meu?",
      "Care e programul de consultații?"
    ]
  },
  {
    keywords: ["decan", "decani", "conducere"],
    label: "CONDUCERE",
    suggestions: [
      "Cine este decanul Facultății de Inginerie?",
      "Cum solicit o audiență la decanat?",
      "Care e programul decanatului?"
    ]
  },
  {
    keywords: ["taxa", "taxe", "plata", "școlarizare", "scolarizare"],
    label: "TAXE",
    suggestions: [
      "Unde achit taxa de școlarizare?",
      "Care sunt termenele de plată?",
      "Există reduceri sau scutiri de taxă?"
    ]
  },
  {
    keywords: ["examen", "sesiune", "restant", "picat"],
    label: "EXAMENE",
    suggestions: [
      "Când e sesiunea de examene?",
      "Ce trebuie să fac dacă am picat un examen?",
      "Cum mă programez la restanță?"
    ]
  },
  {
    keywords: ["admitere", "inscriere", "înscriere", "candidat"],
    label: "ADMITERE",
    suggestions: [
      "Care sunt criteriile de admitere?",
      "Ce documente sunt necesare pentru înscriere?",
      "Când este examenul de admitere?"
    ]
  },
  {
    keywords: ["calendar", "structura", "an universitar", "vacanta", "vacanță"],
    label: "CALENDAR",
    suggestions: [
      "Când începe semestrul II?",
      "Care sunt zilele libere oficiale?",
      "Când e vacanța de iarnă?"
    ]
  },
  {
    keywords: ["calculatoare", "ti", "tehnologia informatiei", "informatie", "ism", "electronica", "electromecanica"],
    label: "SPECIALIZĂRI",
    suggestions: [
      "Care sunt specializările de licență?",
      "Care e diferența între Calculatoare și TI?",
      "Care sunt planurile de învățământ?"
    ]
  },
  {
    keywords: ["regulament", "norme", "hse", "protecția muncii", "protectia muncii"],
    label: "REGULAMENTE",
    suggestions: [
      "Unde găsesc regulamentul studenților?",
      "Care sunt regulile de protecția muncii?",
      "Cum depun o sesizare?"
    ]
  },
  {
    keywords: ["orar", "program", "curs"],
    label: "ORAR",
    suggestions: [
      "Pe ce site găsesc orarul?",
      "Unde se desfășoară cursurile?",
      "Care e programul facultății?"
    ]
  }
];

const MAX_CONTEXTUAL_SUGGESTIONS = 3;

function detectTopicsFromHistory() {
  const history = loadHistory();
  if (history.length === 0) return [];

  // Concatenate all user messages from the last 5 exchanges
  const recentText = history
    .filter(m => m.role === "user")
    .slice(-5)
    .map(m => (m.text || "").toLowerCase())
    .join(" ");

  if (!recentText) return [];

  // Find topics matched by keyword
  const matched = [];
  for (const topic of CONTEXTUAL_TOPICS) {
    const isHit = topic.keywords.some(kw => recentText.includes(kw.toLowerCase()));
    if (isHit) matched.push(topic);
  }

  return matched;
}

function generateContextualSuggestions() {
  const topics = detectTopicsFromHistory();
  if (topics.length === 0) return [];

  // Collect suggestions from matched topics, avoid duplicates,
  // and filter out questions already asked in the current conversation.
  const askedQuestions = new Set(
    loadHistory()
      .filter(m => m.role === "user")
      .map(m => (m.text || "").trim().toLowerCase())
  );

  const pool = [];
  const seenLabels = new Set();

  for (const topic of topics) {
    for (const s of topic.suggestions) {
      const normalized = s.trim().toLowerCase();
      if (!askedQuestions.has(normalized) && !seenLabels.has(normalized)) {
        pool.push({ text: s, label: topic.label });
        seenLabels.add(normalized);
      }
    }
  }

  // Shuffle and take top N for variety on re-render
  const shuffled = pool.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, MAX_CONTEXTUAL_SUGGESTIONS);
}

function renderContextualSuggestions() {
  // Remove any existing contextual block first
  const existing = document.getElementById("contextual-suggestions-block");
  if (existing) existing.remove();

  const suggestions = generateContextualSuggestions();
  if (suggestions.length === 0) return;

  const block = document.createElement("div");
  block.className = "contextual-suggestions";
  block.id = "contextual-suggestions-block";

  const chipsHtml = suggestions
    .map(s => `<button class="contextual-chip" onclick="askContextualSuggestion(this)">${escapeHtml(s.text)}</button>`)
    .join("");

  block.innerHTML = `
    <div class="contextual-suggestions-label">
      ${ICON_SPARK}
      <span>Întrebări sugerate pe baza conversației</span>
    </div>
    <div class="contextual-suggestions-list">${chipsHtml}</div>
  `;

  // Insert BEFORE the typing indicator (i.e., at the end of the message flow)
  chatInner.insertBefore(block, typingIndicator);
  scrollToBottom();
}

function askContextualSuggestion(btn) {
  queryInput.value = btn.textContent;
  autoResize(queryInput);

  // Remove the suggestions block so it doesn't linger
  const block = document.getElementById("contextual-suggestions-block");
  if (block) block.remove();

  sendMessage();
}

/* ══════════════════════════════════════════════════════════════
   FEATURE 7 — Reformulate response
   ══════════════════════════════════════════════════════════════ */

function reformulateResponse(originalQuery, button) {
  if (!originalQuery) {
    showToast("Nu pot reformula — întrebarea originală lipsește.", "info");
    return;
  }

  // Build a reformulation prompt that asks the AI to try again with
  // alternative wording or more specific terms.
  const reformulated = `Te rog să încerci din nou să răspunzi la întrebarea: "${originalQuery}". ` +
    `Reformulează în termeni mai specifici, oferă mai multe detalii din documentele oficiale și citează sursele.`;

  queryInput.value = reformulated;
  autoResize(queryInput);
  showToast("Întrebarea a fost reformulată automat — trimit...", "info", 1500);

  // Auto-send after a brief delay for UX feedback
  setTimeout(() => sendMessage(), 200);
}

/**
 * Finds the user message immediately BEFORE a given bot message.
 * Used by reformulateResponse() to get the original question.
 */
function findOriginalQuestionFor(botMsgId) {
  const history = loadHistory();
  const botIdx = history.findIndex(m => m.id === botMsgId);
  if (botIdx === -1) return null;

  // Walk backwards to find the closest user message
  for (let i = botIdx - 1; i >= 0; i--) {
    if (history[i].role === "user") {
      return history[i].text;
    }
  }
  return null;
}

/* ── UI helpers ────────────────────────────────────────────── */

function autoResize(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = Math.min(textarea.scrollHeight, 120) + "px";
  sendBtn.disabled = textarea.value.trim().length === 0 || isWaiting;
}

function updateCharCount() {
  const len = queryInput.value.length;
  if (len > 400) {
    charCountEl.textContent = len + "/500";
    charCountEl.classList.toggle("warn", len > 480);
  } else {
    charCountEl.textContent = "";
  }
}

function handleKeydown(e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

function scrollToBottom() {
  setTimeout(() => { chatContainer.scrollTop = chatContainer.scrollHeight; }, 50);
}

function hideWelcome() {
  if (welcomeScreen) welcomeScreen.style.display = "none";
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

function askSuggestion(btn) {
  queryInput.value = btn.textContent;
  autoResize(queryInput);
  sendMessage();
}

function showTyping() {
  typingIndicator.classList.add("visible");
  // Hide contextual suggestions while bot is typing
  const block = document.getElementById("contextual-suggestions-block");
  if (block) block.remove();
  scrollToBottom();
}

function hideTyping() {
  typingIndicator.classList.remove("visible");
}

/* ── Source rendering ──────────────────────────────────────── */

function renderSource(src) {
  let label, url, type;

  if (typeof src === "object" && src !== null) {
    label = (src.label || "").trim();
    url = (src.url || "").trim();
    type = src.type || (url ? "link" : "file");
  } else if (typeof src === "string") {
    const s = src.trim();
    if (s.match(/^https?:\/\//i)) {
      label = "Pagină oficială";
      url = s;
      type = "link";
    } else {
      label = s;
      url = "";
      type = "file";
    }
  } else {
    return "";
  }

  if (!label && !url) return "";

  if (type === "link" && url) {
    return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" ' +
           'class="source-link" title="' + escapeHtml(url) + '">' +
           ICON_LINK + '<span class="source-link-label">' +
           escapeHtml(label || "Sursă oficială") + '</span></a>';
  }

  if (type === "file" && label && label.match(/\.(txt|pdf|docx|md)$/i)) {
    return '<a href="/documents/' + encodeURIComponent(label) + '" target="_blank" rel="noopener noreferrer" ' +
           'class="source-link" title="Document local: ' + escapeHtml(label) + '">' +
           ICON_FILE + '<span class="source-link-label">' + escapeHtml(label) + '</span></a>';
  }

  return '<span class="source-tag">' + escapeHtml(label) + '</span>';
}

/* ── Message bubble ────────────────────────────────────────── */

function addMessage(text, role, extra = {}) {
  hideWelcome();

  const msgDiv = document.createElement("div");
  msgDiv.className = "message " + role;
  if (extra.msgId) msgDiv.dataset.msgId = extra.msgId;

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = role === "user" ? "Tu" : "UB";

  const body = document.createElement("div");
  body.className = "msg-body";
  if (extra.rejected) body.classList.add("rejected");
  if (extra.error) body.classList.add("error-msg");

  if (role === "bot") {
    body.innerHTML = marked.parse(text);

    if (extra.sources && extra.sources.length > 0) {
      const sourcesHtml = extra.sources
        .map(renderSource)
        .filter(html => html.length > 0)
        .join("");

      if (sourcesHtml) {
        const srcDiv = document.createElement("div");
        srcDiv.className = "msg-sources";
        srcDiv.innerHTML =
          '<div class="msg-sources-label">\uD83D\uDCC4 Surse</div>' +
          '<div class="msg-sources-list">' + sourcesHtml + '</div>';
        body.appendChild(srcDiv);
      }
    }

    // Action bar for bot messages
    const actions = document.createElement("div");
    actions.className = "msg-actions";

    const currentFeedback = getFeedback(extra.msgId);
    const safeText = JSON.stringify(text).replace(/"/g, "&quot;");

    actions.innerHTML = `
      <button class="msg-action-btn" onclick="copyMessageText(${safeText}, this)" title="Copiază răspunsul">
        ${ICON_COPY} Copiază
      </button>
      <button class="msg-action-btn action-reformulate" onclick="reformulateResponse(findOriginalQuestionFor('${extra.msgId}'), this)" title="Reformulează — încearcă alt răspuns">
        ${ICON_REFRESH} Reformulează
      </button>
      <button class="msg-action-btn ${currentFeedback === 'up' ? 'active-up' : ''}" data-feedback="up" onclick="sendFeedback('${extra.msgId}', 'up', this)" title="Răspuns util">
        ${ICON_THUMB_UP} Util
      </button>
      <button class="msg-action-btn ${currentFeedback === 'down' ? 'active-down' : ''}" data-feedback="down" onclick="sendFeedback('${extra.msgId}', 'down', this)" title="Răspuns incorect">
        ${ICON_THUMB_DOWN} Incorect
      </button>
    `;
    body.appendChild(actions);
  } else {
    body.textContent = text;
  }

  if (extra.timestamp) {
    const ts = document.createElement("div");
    ts.className = "msg-timestamp";
    ts.textContent = formatRelativeTime(extra.timestamp);
    ts.title = new Date(extra.timestamp).toLocaleString("ro-RO");
    body.appendChild(ts);
  }

  msgDiv.appendChild(avatar);
  msgDiv.appendChild(body);
  chatInner.insertBefore(msgDiv, typingIndicator);
  scrollToBottom();
}

/* ── Send message ──────────────────────────────────────────── */

async function sendMessage() {
  const query = queryInput.value.trim();
  if (!query || isWaiting) return;

  // Remove any existing contextual suggestions block when sending a new message
  const block = document.getElementById("contextual-suggestions-block");
  if (block) block.remove();

  const userMsgId = appendToHistory("user", query);
  addMessage(query, "user", { msgId: userMsgId, timestamp: Date.now() });

  queryInput.value = "";
  autoResize(queryInput);
  updateCharCount();
  isWaiting = true;
  sendBtn.disabled = true;
  showTyping();

  let data;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    const response = await fetch(CHAT_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    data = await response.json();
  } catch (err) {
    hideTyping();
    const errorMsg = err.name === "AbortError"
      ? "Conexiunea a expirat. Vă rugăm să încercați din nou."
      : "Conexiune întreruptă. Reîncărcați pagina și încercați din nou.";
    const errMsgId = appendToHistory("bot", errorMsg, { error: true });
    addMessage(errorMsg, "bot", { error: true, msgId: errMsgId, timestamp: Date.now() });

    isWaiting = false;
    sendBtn.disabled = queryInput.value.trim().length === 0;
    queryInput.focus();
    return;
  }

  hideTyping();

  const botText = data.answer || "Nu am primit un răspuns valid.";
  const botExtra = {
    sources: data.sources || [],
    rejected: !!data.rejected,
    fallback: !!data.fallback,
    error: !!data.error,
  };
  const botMsgId = appendToHistory("bot", botText, botExtra);
  addMessage(botText, "bot", { ...botExtra, msgId: botMsgId, timestamp: Date.now() });

  // Show contextual suggestions AFTER the bot reply lands
  // Don't show on error/rejected messages — those need refocus on the issue, not new tangents
  if (!botExtra.error && !botExtra.rejected) {
    setTimeout(() => renderContextualSuggestions(), 400);
  }

  isWaiting = false;
  sendBtn.disabled = queryInput.value.trim().length === 0;
  queryInput.focus();
}

/* ── Clear chat ────────────────────────────────────────────── */

async function clearChat() {
  archiveCurrentConversation();

  chatInner.querySelectorAll(".message").forEach(m => m.remove());
  // Also remove contextual suggestions
  const block = document.getElementById("contextual-suggestions-block");
  if (block) block.remove();

  if (welcomeScreen) welcomeScreen.style.display = "";
  clearStoredHistory();

  renderSidebar();

  try {
    await fetch(SESSION_RESET_API, { method: "POST" });
  } catch (e) {}
}

/* ── Initialize on page load ───────────────────────────────── */

deduplicateArchives();
restoreHistory();
renderSidebar();

// Show contextual suggestions if there's already a conversation in history
// (e.g. user refreshed the page after asking something)
if (loadHistory().length > 0) {
  setTimeout(() => renderContextualSuggestions(), 600);
}

queryInput.focus();