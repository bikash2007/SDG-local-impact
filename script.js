const STORAGE_FAVS_KEY = "sdg3_favs_v1";
const STORAGE_ADDED_KEY = "sdg3_added_v1";

const state = {
  records: [],
  search: "",
  category: "all",
  sort: "default",
  favOnly: false,
  favorites: loadJsonStorage(STORAGE_FAVS_KEY, []),
};

const els = {
  cardsGrid: document.querySelector("#cards-grid"),
  summaryStats: document.querySelector("#summary-stats"),
  statusMessage: document.querySelector("#status-message"),
  searchInput: document.querySelector("#search-input"),
  categoryFilter: document.querySelector("#category-filter"),
  sortSelect: document.querySelector("#sort-select"),
  favOnlyBtn: document.querySelector("#fav-only"),
  form: document.querySelector("#record-form"),
};

function loadJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

async function init() {
  bindEvents();
  try {
    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const baseRecords = await res.json();
    const addedRecords = loadJsonStorage(STORAGE_ADDED_KEY, []);
    state.records = [...baseRecords, ...addedRecords];
    render();
  } catch (err) {
    els.statusMessage.textContent =
      "Could not load data.json. Open via VS Code Live Server or GitHub Pages, not file://.";
    console.error(err);
  }
}

function getFilteredRecords() {
  const query = state.search.trim().toLowerCase();

  const filtered = state.records.filter((item) => {
    const {
      name = "",
      ward = "",
      category = "",
      openHours = "",
      services = "",
      notes = "",
    } = item;

    const matchesQuery =
      !query ||
      [name, ward, category, openHours, services, notes].some((field) =>
        String(field).toLowerCase().includes(query),
      );
    const matchesCategory =
      state.category === "all" || category === state.category;
    const matchesFav = !state.favOnly || state.favorites.includes(item.id);
    return matchesQuery && matchesCategory && matchesFav;
  });

  if (state.sort === "asc") {
    return [...filtered].sort(
      (a, b) => Number(a.consultationOrFeeNpr) - Number(b.consultationOrFeeNpr),
    );
  }
  if (state.sort === "desc") {
    return [...filtered].sort(
      (a, b) => Number(b.consultationOrFeeNpr) - Number(a.consultationOrFeeNpr),
    );
  }
  return filtered;
}

function renderSummary(items) {
  const metrics = items.reduce(
    (acc, item) => {
      acc.count += 1;
      acc.totalFee += Number(item.consultationOrFeeNpr) || 0;
      if (state.favorites.includes(item.id)) acc.favCount += 1;
      return acc;
    },
    { count: 0, totalFee: 0, favCount: 0 },
  );

  const avgFee = metrics.count
    ? Math.round(metrics.totalFee / metrics.count)
    : 0;

  const stats = [
    {
      label: "Shown facilities",
      value: `${metrics.count} of ${state.records.length}`,
    },
    { label: "Avg starting NPR", value: `NPR ${avgFee}` },
    { label: "Saved favourites", value: String(metrics.favCount) },
  ];

  els.summaryStats.innerHTML = stats
    .map(
      ({ label, value }) => `
        <div class="stat-card">
          <div class="card-meta">${label}</div>
          <strong>${value}</strong>
        </div>
      `,
    )
    .join("");
}

function renderCards(items) {
  if (!items.length) {
    els.statusMessage.textContent =
      "No health facilities match your search or filter.";
    els.cardsGrid.innerHTML = "";
    return;
  }

  els.statusMessage.textContent = "";

  els.cardsGrid.innerHTML = items
    .map((item) => {
      const {
        id,
        name,
        ward,
        category,
        consultationOrFeeNpr,
        openHours,
        services,
        lastChecked,
        notes,
      } = item;
      const isFav = state.favorites.includes(id);

      return `
        <article class="card" data-id="${id}">
          <h3>${name}</h3>
          <p class="card-meta">${ward} · ${category} · Checked ${lastChecked}</p>
          <p><strong>From NPR ${Number(consultationOrFeeNpr)}</strong> · ${openHours}</p>
          <p>Services: ${services}</p>
          ${notes ? `<p>${notes}</p>` : ""}
          <button
            type="button"
            class="fav-btn ${isFav ? "is-fav" : ""}"
            data-action="toggle-fav"
            aria-pressed="${isFav}"
          >
            ${isFav ? "Saved" : "Save favourite"}
          </button>
        </article>
      `;
    })
    .join("");
}

function render() {
  const visible = getFilteredRecords();
  renderSummary(visible);
  renderCards(visible);
}

function validateForm(data) {
  const errors = {};
  if (!data.name.trim()) errors.name = "Enter a facility name.";
  if (!data.ward.trim()) errors.ward = "Enter a ward or tole.";
  if (!data.category) errors.category = "Choose a category.";
  if (
    data.fee === "" ||
    Number.isNaN(Number(data.fee)) ||
    Number(data.fee) < 0
  ) {
    errors.fee = "Enter 0 or a positive number.";
  }
  if (!data.openHours.trim()) errors.openHours = "Enter opening hours.";
  if (!data.services.trim()) errors.services = "Enter at least one service.";
  return errors;
}

function showFormErrors(errors) {
  els.form.querySelectorAll(".error-msg").forEach((el) => {
    const field = el.dataset.for;
    el.textContent = errors[field] || "";
  });
}

function bindEvents() {
  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    render();
  });

  els.categoryFilter.addEventListener("change", (e) => {
    state.category = e.target.value;
    render();
  });

  els.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    render();
  });

  els.favOnlyBtn.addEventListener("click", () => {
    state.favOnly = !state.favOnly;
    els.favOnlyBtn.setAttribute("aria-pressed", String(state.favOnly));
    render();
  });

  els.cardsGrid.addEventListener("click", (e) => {
    const btn = e.target.closest('[data-action="toggle-fav"]');
    if (!btn) return;
    const card = btn.closest(".card");
    const id = card?.dataset.id;
    if (!id) return;

    state.favorites = state.favorites.includes(id)
      ? state.favorites.filter((favId) => favId !== id)
      : [...state.favorites, id];

    saveJsonStorage(STORAGE_FAVS_KEY, state.favorites);
    render();
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const formData = new FormData(els.form);
    const payload = {
      name: String(formData.get("name") || ""),
      ward: String(formData.get("ward") || ""),
      category: String(formData.get("category") || ""),
      fee: String(formData.get("fee") || ""),
      openHours: String(formData.get("openHours") || ""),
      services: String(formData.get("services") || ""),
      notes: String(formData.get("notes") || ""),
    };

    const errors = validateForm(payload);
    showFormErrors(errors);
    if (Object.keys(errors).length) return;

    const newRecord = {
      id: `local-${Date.now()}`,
      name: payload.name.trim(),
      ward: payload.ward.trim(),
      category: payload.category,
      consultationOrFeeNpr: Number(payload.fee),
      openHours: payload.openHours.trim(),
      services: payload.services.trim(),
      lastChecked: new Date().toISOString().slice(0, 10),
      notes: payload.notes.trim(),
    };

    const addedRecords = loadJsonStorage(STORAGE_ADDED_KEY, []);
    saveJsonStorage(STORAGE_ADDED_KEY, [...addedRecords, newRecord]);

    state.records = [...state.records, newRecord];
    els.form.reset();
    render();
  });
}

init();
