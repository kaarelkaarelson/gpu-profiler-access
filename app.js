const NCU_META = {
  works:        { icon: "✅", label: "Works",        order: 0 },
  one_line_fix: { icon: "🔧", label: "One-line fix",  order: 1 },
  blocked:      { icon: "❌", label: "Blocked",       order: 2 },
  unknown:      { icon: "❓", label: "Unknown",       order: 3 },
};

const ISOLATION_LABEL = {
  passthru: "Passthru",
  vgpu: "vGPU",
  container: "Container",
  unknown: "Unknown",
};

const EVIDENCE_TIER_LABEL = {
  T1: "T1 — Verified by us (dated test log)",
  T2: "T2 — Vendor-confirmed (staff statement / docs)",
  T3: "T3 — First-hand community report (verbatim quote)",
  T4: "T4 — Consensus / suggestion, explicitly unconfirmed",
};

const ROOT_META = {
  yes:     { label: "Yes", order: 0 },
  no:      { label: "No",  order: 1 },
  unknown: { label: "?",   order: 2 },
};

// Closed sets per spec Section 4.2 — any row.ncu/isolation/evidenceTier/root
// value outside these fails validation loudly rather than silently rendering
// as "Unknown". Chip is intentionally NOT enforced as a closed set here —
// see README "Deterministic columns" for why.
const VALID_NCU = Object.keys(NCU_META);
const VALID_ISOLATION = Object.keys(ISOLATION_LABEL);
const VALID_EVIDENCE_TIER = Object.keys(EVIDENCE_TIER_LABEL);
const VALID_ROOT = Object.keys(ROOT_META);

function validateRows(rows) {
  const errors = [];
  rows.forEach((row, i) => {
    const who = `Row ${i} (${row.vendor || "?"}${row.tierLabel ? " / " + row.tierLabel : ""})`;
    if (!VALID_NCU.includes(row.ncu)) {
      errors.push(`${who}: invalid ncu "${row.ncu}" — must be one of ${VALID_NCU.join(", ")}`);
    }
    if (!VALID_ISOLATION.includes(row.isolation)) {
      errors.push(`${who}: invalid isolation "${row.isolation}" — must be one of ${VALID_ISOLATION.join(", ")}`);
    }
    if (!VALID_EVIDENCE_TIER.includes(row.evidenceTier)) {
      errors.push(`${who}: invalid evidenceTier "${row.evidenceTier}" — must be one of ${VALID_EVIDENCE_TIER.join(", ")}`);
    }
    if (!VALID_ROOT.includes(row.root)) {
      errors.push(`${who}: invalid root "${row.root}" — must be one of ${VALID_ROOT.join(", ")}`);
    }
    if (row.price !== null && row.price !== undefined && typeof row.price !== "number") {
      errors.push(`${who}: price must be numeric or null, got ${typeof row.price} (${JSON.stringify(row.price)})`);
    }
    if (!row.vendor || typeof row.vendor !== "string") {
      errors.push(`${who}: missing or non-string vendor name`);
    }
    if (!row.chip || typeof row.chip !== "string") {
      errors.push(`${who}: missing or non-string chip`);
    }
  });
  return errors;
}

function renderValidationBanner(errors) {
  if (!errors.length) return;
  console.error("gpuncu data.json validation failed:\n" + errors.join("\n"));
  const banner = document.createElement("div");
  banner.className = "validation-banner";
  banner.innerHTML = `<strong>${errors.length} data.json validation issue${errors.length > 1 ? "s" : ""}</strong> (see console for details) — some rows may render incorrectly until fixed.`;
  document.querySelector(".card").prepend(banner);
}

let ROWS = [];
let sortKey = "ncu";
let sortDir = 1;

function formatPrice(price) {
  if (price === null || price === undefined) return "—";
  return "$" + Number(price).toFixed(2);
}

function rowSortValue(row, key) {
  if (key === "ncu") return NCU_META[row.ncu] ? NCU_META[row.ncu].order : 99;
  if (key === "root") return ROOT_META[row.root] ? ROOT_META[row.root].order : 99;
  if (key === "price") return row.price === null || row.price === undefined ? Infinity : row.price;
  if (key === "isolation") return ISOLATION_LABEL[row.isolation] || "";
  return (row[key] || "").toString().toLowerCase();
}

function sortRows(rows) {
  const sorted = rows.slice().sort((a, b) => {
    const av = rowSortValue(a, sortKey);
    const bv = rowSortValue(b, sortKey);
    if (av < bv) return -1 * sortDir;
    if (av > bv) return 1 * sortDir;
    return a.vendor.localeCompare(b.vendor);
  });
  return sorted;
}

function renderTable() {
  const tbody = document.getElementById("matrix-body");
  tbody.innerHTML = "";
  const rows = sortRows(ROWS);

  rows.forEach((row, idx) => {
    const tr = document.createElement("tr");
    tr.addEventListener("click", () => openExpand(row));

    const meta = NCU_META[row.ncu] || NCU_META.unknown;
    const rootMeta = ROOT_META[row.root] || ROOT_META.unknown;

    tr.innerHTML = `
      <td class="cell-vendor">${escapeHtml(row.vendor)}</td>
      <td class="cell-ncu state-${row.ncu}"><span class="ncu-inner">${meta.icon} ${meta.label}</span></td>
      <td class="cell-tier">${row.tierLabel ? escapeHtml(row.tierLabel) : "—"}</td>
      <td class="cell-chip">${escapeHtml(row.chip || "Unknown")}</td>
      <td class="cell-isolation">${ISOLATION_LABEL[row.isolation] || "Unknown"}</td>
      <td class="cell-root">${rootMeta.label}</td>
      <td class="cell-price">${formatPrice(row.price)}</td>
    `;
    tbody.appendChild(tr);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function openExpand(row) {
  const meta = NCU_META[row.ncu] || NCU_META.unknown;
  const rootMeta = ROOT_META[row.root] || ROOT_META.unknown;
  const overlay = document.getElementById("expand-overlay");
  const card = document.getElementById("expand-card");

  const receiptHtml = row.receiptLink
    ? `${escapeHtml(row.receipt)} <a href="${row.receiptLink}" target="_blank" rel="noopener">source →</a>`
    : escapeHtml(row.receipt || "");

  card.innerHTML = `
    <h3>${escapeHtml(row.vendor)}${row.tierLabel ? " — " + escapeHtml(row.tierLabel) : ""}</h3>
    <div class="expand-meta">${meta.icon} ${meta.label} · ${ISOLATION_LABEL[row.isolation] || "Unknown"} · root: ${rootMeta.label} · ${formatPrice(row.price)}/hr${row.date ? " · tested " + escapeHtml(row.date) : ""}</div>

    <div class="expand-field">
      <div class="expand-field-label">Evidence tier</div>
      <div class="expand-field-value">${EVIDENCE_TIER_LABEL[row.evidenceTier] || row.evidenceTier || "—"}</div>
    </div>

    <div class="expand-field">
      <div class="expand-field-label">Receipt</div>
      <div class="expand-field-value">${receiptHtml}</div>
    </div>

    ${row.accessScope ? `
    <div class="expand-field">
      <div class="expand-field-label">Access scope</div>
      <div class="expand-field-value">${escapeHtml(row.accessScope)}</div>
    </div>` : ""}

    ${row.notes ? `
    <div class="expand-field">
      <div class="expand-field-label">Notes</div>
      <div class="expand-field-value">${escapeHtml(row.notes)}</div>
    </div>` : ""}

    <div class="expand-close" id="expand-close">Close ✕</div>
  `;

  overlay.hidden = false;
  document.getElementById("expand-close").addEventListener("click", closeExpand);
}

function closeExpand() {
  document.getElementById("expand-overlay").hidden = true;
}

function initSortHeaders() {
  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.getAttribute("data-sort");
      if (sortKey === key) {
        sortDir *= -1;
      } else {
        sortKey = key;
        sortDir = 1;
      }
      document.querySelectorAll("th[data-sort]").forEach((h) => h.classList.remove("active-sort"));
      th.classList.add("active-sort");
      renderTable();
    });
  });
}

document.getElementById("expand-overlay").addEventListener("click", (e) => {
  if (e.target.id === "expand-overlay") closeExpand();
});

fetch("data.json")
  .then((r) => r.json())
  .then((data) => {
    ROWS = data.rows;
    document.getElementById("updated-date").textContent = formatUpdatedDate(data.updated);
    renderValidationBanner(validateRows(ROWS));
    initSortHeaders();
    renderTable();
  });

function formatUpdatedDate(iso) {
  if (!iso) return "";
  const [y, m] = iso.split("-");
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return months[parseInt(m, 10) - 1] + " " + y;
}
