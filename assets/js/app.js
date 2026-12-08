/**
 * DIGTA Invite Catalog - Modular Vanilla JS
 * Mengelola tema gelap/terang, data katalog statis, pencarian/filter, dan modal pratinjau.
 */

// 1. Konfigurasi Aset Logo (Opsional: isi kedua path jika memakai 2 file SVG berbeda untuk Light & Dark Mode)
const LOGO_CONFIG = {
  light: "assets/images/digta-invite-lockup.svg",
  dark: "assets/images/digta-invite-lockup-dark.svg"
};
const PAGE_SIZE = 8;

// 2. Data katalog dibuat otomatis oleh scripts/build-catalog.mjs (data/cards.json)
const DATA_URL = "data/cards.json";
let CARDS_DATA = [];

// Helper: escape teks dari card.json sebelum disisipkan ke HTML
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// State Aplikasi
let activeCategory = "all";
let searchQuery = "";
let currentPage = 1;

// Elemen DOM
const htmlEl = document.documentElement;
const themeToggleBtn = document.getElementById("themeToggle");
const brandLogoImg = document.getElementById("brandLogoImg");
const searchInput = document.getElementById("searchInput");
const filterBar = document.querySelector(".filter-bar");
const catalogGrid = document.getElementById("catalogGrid");
const resultCount = document.getElementById("resultCount");
const emptyState = document.getElementById("emptyState");
const pagination = document.getElementById("pagination");
const resetFilterBtn = document.getElementById("resetFilterBtn");

// Elemen Modal
const previewModal = document.getElementById("previewModal");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalImage = document.getElementById("modalImage");
const modalCategory = document.getElementById("modalCategory");
const modalCode = document.getElementById("modalCode");
const modalTitle = document.getElementById("modalTitle");
const modalDescription = document.getElementById("modalDescription");
const btnLiveDemo = document.getElementById("btnLiveDemo");
const btnDiscuss = document.getElementById("btnDiscuss");

// ==========================================================================
// Theme Management (Light / Dark Mode)
// ==========================================================================
function applyTheme(theme) {
  htmlEl.setAttribute("data-theme", theme);
  localStorage.setItem("digta-theme", theme);

  if (brandLogoImg) {
    brandLogoImg.src = theme === "dark" ? LOGO_CONFIG.dark : LOGO_CONFIG.light;
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem("digta-theme");
  if (savedTheme === "dark" || savedTheme === "light") {
    applyTheme(savedTheme);
    return;
  }
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(prefersDark ? "dark" : "light");
}

themeToggleBtn.addEventListener("click", () => {
  const current = htmlEl.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

// ==========================================================================
// Render Catalog
// ==========================================================================
function getCardCategories(card) {
  const raw = card.category ?? card.categories ?? "Lainnya";
  const values = Array.isArray(raw) ? raw : [raw];
  const categories = [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
  return categories.length ? categories : ["Lainnya"];
}

function getFilteredCards() {
  const q = searchQuery.trim().toLowerCase();
  return CARDS_DATA.filter((card) => {
    const categories = getCardCategories(card);
    const matchesCategory = activeCategory === "all" || categories.includes(activeCategory);
    const searchable = [card.title, ...categories, card.code, card.description]
      .map((value) => String(value ?? "").toLowerCase());
    const matchesSearch = !q || searchable.some((value) => value.includes(q));
    return matchesCategory && matchesSearch;
  });
}

function renderPagination(totalItems) {
  pagination.innerHTML = "";
  const totalPages = Math.ceil(totalItems / PAGE_SIZE);
  if (totalPages <= 1) return;

  const addButton = (label, page, options = {}) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `page-btn${options.active ? " active" : ""}`;
    button.textContent = label;
    button.disabled = Boolean(options.disabled);
    if (options.active) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      currentPage = page;
      renderCatalog();
      document.querySelector(".catalog-section").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    pagination.appendChild(button);
  };

  addButton("‹", Math.max(1, currentPage - 1), { disabled: currentPage === 1 });
  for (let page = 1; page <= totalPages; page += 1) {
    addButton(String(page), page, { active: page === currentPage });
  }
  addButton("›", Math.min(totalPages, currentPage + 1), { disabled: currentPage === totalPages });
}

function renderCatalog() {
  const filtered = getFilteredCards();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageCards = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  catalogGrid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    resultCount.textContent = "0 desain ditemukan";
    pagination.innerHTML = "";
    return;
  }

  emptyState.classList.add("hidden");
  resultCount.textContent = `Menampilkan ${startIndex + 1}–${Math.min(startIndex + PAGE_SIZE, filtered.length)} dari ${filtered.length} desain`;
  renderPagination(filtered.length);

  pageCards.forEach((card) => {
    const categories = getCardCategories(card);
    const article = document.createElement("article");
    article.className = "card-item";
    article.setAttribute("tabindex", "0");
    article.setAttribute("role", "button");
    article.setAttribute("aria-label", `Pratinjau desain ${card.title}`);

    article.innerHTML = `
      <div class="card-thumb">
        <img src="${esc(card.image)}" alt="${esc(card.title)}" loading="lazy">
        <span class="card-code-tag">${esc(card.code)}</span>
      </div>
      <div class="card-body">
        <div class="card-categories">${categories.map((category) => `<span class="card-category">${esc(category)}</span>`).join("")}</div>
        <h3 class="card-title">${esc(card.title)}</h3>
        <p class="card-excerpt">${esc(card.description)}</p>
        <span class="card-footer-link">
          Lihat Pratinjau &rarr;
        </span>
      </div>
    `;

    article.addEventListener("click", () => openModal(card));
    article.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(card);
      }
    });

    catalogGrid.appendChild(article);
  });
}

// ==========================================================================
// Modal Preview
// ==========================================================================
function openModal(card) {
  modalImage.src = card.image;
  modalImage.alt = `Pratinjau ${card.title}`;
  modalCategory.textContent = getCardCategories(card).join(" · ");
  modalCode.textContent = card.code;
  modalTitle.textContent = card.title;
  modalDescription.textContent = card.description;

  btnLiveDemo.setAttribute("href", card.demoUrl || "#");
  btnLiveDemo.setAttribute("target", "_blank");
  btnLiveDemo.setAttribute("rel", "noopener");
  btnDiscuss.setAttribute("href", card.discussUrl || "#");
  if (card.discussUrl && card.discussUrl !== "#") {
    btnDiscuss.setAttribute("target", "_blank");
    btnDiscuss.setAttribute("rel", "noopener");
  } else {
    btnDiscuss.removeAttribute("target");
  }

  previewModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  closeModalBtn.focus();
}

function closeModal() {
  previewModal.classList.add("hidden");
  document.body.style.overflow = "";
}

closeModalBtn.addEventListener("click", closeModal);

previewModal.addEventListener("click", (e) => {
  if (e.target === previewModal) {
    closeModal();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !previewModal.classList.contains("hidden")) {
    closeModal();
  }
});

// ==========================================================================
// Filter & Search Listeners (tombol kategori dibuat dari data/cards.json)
// ==========================================================================
function setActiveFilter(category) {
  activeCategory = category;
  currentPage = 1;
  filterBar.querySelectorAll(".filter-btn").forEach((b) => {
    const isActive = b.dataset.category === category;
    b.classList.toggle("active", isActive);
    b.setAttribute("aria-selected", isActive ? "true" : "false");
  });
}

function renderFilters() {
  const categories = [...new Set(CARDS_DATA.flatMap((card) => getCardCategories(card)))].sort((a, b) => a.localeCompare(b, "id"));
  filterBar.innerHTML = "";
  ["all", ...categories].forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-btn";
    btn.dataset.category = cat;
    btn.setAttribute("role", "tab");
    btn.textContent = cat === "all" ? "Semua" : cat;
    btn.addEventListener("click", () => {
      setActiveFilter(cat);
      renderCatalog();
    });
    filterBar.appendChild(btn);
  });
  setActiveFilter("all");
}

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  currentPage = 1;
  renderCatalog();
});

resetFilterBtn.addEventListener("click", () => {
  searchQuery = "";
  searchInput.value = "";
  setActiveFilter("all");
  renderCatalog();
});

// ==========================================================================
// Init
// ==========================================================================
document.getElementById("currentYear").textContent = new Date().getFullYear();
initTheme();

async function loadCatalog() {
  try {
    const res = await fetch(DATA_URL, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    CARDS_DATA = await res.json();
  } catch (err) {
    console.error("Gagal memuat katalog:", err);
    CARDS_DATA = [];
    resultCount.textContent =
      "Data katalog belum tersedia. Jalankan scripts/build-catalog.mjs atau deploy lewat GitHub Actions / Cloudflare Pages.";
    renderFilters();
    return;
  }
  renderFilters();
  renderCatalog();
}

loadCatalog();
