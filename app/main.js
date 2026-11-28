// DealBeacon finder logic: reads DEALS from data.js, renders the cards, and runs
// search, category / store / discount / verdict filters, sorting, and the
// cross-store comparison view. The page state also lives in the URL query
// string, so a filtered view can be shared as a link.

const SIGNAL_LABELS = {
  "new-low": "New low",
  "strong": "Strong price",
  "routine": "Routine sale"
};

const CATEGORY_ORDER = ["TVs", "Audio", "Gaming", "Computing", "Home & Kitchen", "Toys", "Beauty"];

const state = {
  query: "",
  category: "all",
  store: "all",
  minDiscount: 0,
  signal: "all",
  sort: "discount",
  view: "all"
};

const els = {
  search: document.getElementById("search-input"),
  chips: document.getElementById("category-chips"),
  store: document.getElementById("store-filter"),
  discount: document.getElementById("discount-filter"),
  signal: document.getElementById("signal-filter"),
  sort: document.getElementById("sort-select"),
  results: document.getElementById("results-line"),
  grid: document.getElementById("deal-grid"),
  empty: document.getElementById("empty-note"),
  tabAll: document.getElementById("tab-all"),
  tabCompare: document.getElementById("tab-compare"),
  allView: document.getElementById("all-view"),
  compareView: document.getElementById("compare-view"),
  compareList: document.getElementById("compare-list")
};

function moneyOf(amount) {
  return "$" + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function discountOf(deal) {
  return Math.round((1 - deal.sale / deal.usual) * 100);
}

function savingsOf(deal) {
  return deal.usual - deal.sale;
}

function checkedLabel() {
  const d = new Date(DEAL_CHECKED_AT);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  return "Checked " + months[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear() +
    ", " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + " UTC";
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function dealMatches(deal, query) {
  if (!query) return true;
  const haystack = (deal.name + " " + deal.store + " " + deal.category).toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => haystack.indexOf(word) !== -1);
}

function applyFilters(deals) {
  return deals.filter((deal) => {
    if (!dealMatches(deal, state.query)) return false;
    if (state.category !== "all" && deal.category !== state.category) return false;
    if (state.store !== "all" && deal.store !== state.store) return false;
    if (discountOf(deal) < state.minDiscount) return false;
    if (state.signal !== "all" && deal.signal !== state.signal) return false;
    return true;
  });
}

function sortDeals(deals) {
  const sorted = deals.slice();
  if (state.sort === "discount") sorted.sort((a, b) => discountOf(b) - discountOf(a) || a.sale - b.sale);
  if (state.sort === "price-low") sorted.sort((a, b) => a.sale - b.sale);
  if (state.sort === "price-high") sorted.sort((a, b) => b.sale - a.sale);
  if (state.sort === "savings") sorted.sort((a, b) => savingsOf(b) - savingsOf(a));
  if (state.sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
  return sorted;
}

function cardHtml(deal) {
  const pct = discountOf(deal);
  const note = deal.note ? '<p class="condition-note">' + escapeHtml(deal.note) + "</p>" : "";
  return '<article class="deal-card">' +
    '<div class="card-top"><span class="category-tag">' + escapeHtml(deal.category) + "</span>" +
    '<span class="signal signal-' + deal.signal + '">' + SIGNAL_LABELS[deal.signal] + "</span></div>" +
    '<h3 class="deal-name">' + escapeHtml(deal.name) + "</h3>" +
    '<p class="store-name">' + escapeHtml(deal.store) + "</p>" +
    '<div class="price-row"><span class="sale-price">' + moneyOf(deal.sale) + "</span>" +
    '<span class="usual-price">' + moneyOf(deal.usual) + "</span>" +
    '<span class="discount-badge">-' + pct + "%</span></div>" +
    '<p class="save-line">You save ' + moneyOf(savingsOf(deal)) + "</p>" +
    '<p class="evidence">' + escapeHtml(deal.evidence) + "</p>" +
    note +
    '<p class="check-line">' + checkedLabel() + " &middot; Source: " + escapeHtml(deal.source) + "</p>" +
    '<a class="store-link" href="' + escapeHtml(deal.url) + '" target="_blank" rel="noopener">View at ' + escapeHtml(deal.store) + " &rarr;</a>" +
    "</article>";
}

function renderDeals() {
  const filtered = sortDeals(applyFilters(DEALS));
  els.grid.innerHTML = filtered.map(cardHtml).join("");
  els.empty.hidden = filtered.length > 0;
  const total = DEALS.length;
  els.results.innerHTML = "Showing <strong>" + filtered.length + " of " + total + " deals</strong>" +
    (filtered.length !== total ? " matching your filters" : "") +
    " &middot; sorted by " + els.sort.options[els.sort.selectedIndex].text.toLowerCase();
}

function compareGroups() {
  const byGroup = {};
  DEALS.forEach((deal) => {
    byGroup[deal.group] = byGroup[deal.group] || [];
    byGroup[deal.group].push(deal);
  });
  return Object.keys(byGroup)
    .map((key) => byGroup[key])
    .filter((group) => group.length > 1)
    .map((group) => group.slice().sort((a, b) => a.sale - b.sale));
}

function renderCompare() {
  const groups = compareGroups();
  els.compareList.innerHTML = groups.map((group) => {
    const cheapest = group[0];
    const cols = group.map((deal) => {
      const lowest = deal === cheapest && group[0].sale !== group[group.length - 1].sale;
      const flag = lowest ? '<span class="lowest-flag">Lowest price</span>' : "";
      return '<div class="compare-col' + (lowest ? " lowest" : "") + '">' +
        '<p class="store-name">' + escapeHtml(deal.store) + "</p>" +
        '<div class="price-row"><span class="sale-price">' + moneyOf(deal.sale) + "</span>" +
        '<span class="usual-price">' + moneyOf(deal.usual) + "</span>" +
        '<span class="discount-badge">-' + discountOf(deal) + "%</span></div>" +
        flag +
        '<a class="store-link" href="' + escapeHtml(deal.url) + '" target="_blank" rel="noopener">View at ' + escapeHtml(deal.store) + " &rarr;</a>" +
        "</div>";
    }).join("");
    const diff = group[group.length - 1].sale - group[0].sale;
    const verdict = diff === 0
      ? "The same price at both stores."
      : cheapest.store + " is " + moneyOf(diff) + " cheaper than " + group[group.length - 1].store + ".";
    return '<div class="compare-card"><h3>' + escapeHtml(group[0].name) + "</h3>" +
      '<div class="compare-cols">' + cols + "</div>" +
      '<p class="compare-verdict">' + verdict + " " + checkedLabel() + ".</p></div>";
  }).join("");
}

function setView(view) {
  state.view = view;
  const comparing = view === "compare";
  els.allView.hidden = comparing;
  els.compareView.hidden = !comparing;
  els.tabAll.classList.toggle("active", !comparing);
  els.tabCompare.classList.toggle("active", comparing);
  els.tabAll.setAttribute("aria-selected", String(!comparing));
  els.tabCompare.setAttribute("aria-selected", String(comparing));
  if (comparing) {
    renderCompare();
    els.results.textContent = compareGroups().length + " products sold at more than one store — compare their prices side by side.";
  } else {
    renderDeals();
  }
  writeStateToUrl();
}

function renderChips() {
  const chips = ["all"].concat(CATEGORY_ORDER);
  els.chips.innerHTML = chips.map((cat) => {
    const label = cat === "all" ? "All categories" : cat;
    const count = cat === "all" ? DEALS.length : DEALS.filter((d) => d.category === cat).length;
    return '<button type="button" class="chip' + (state.category === cat ? " active" : "") +
      '" data-category="' + escapeHtml(cat) + '">' + escapeHtml(label) + " (" + count + ")</button>";
  }).join("");
  els.chips.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.category = chip.getAttribute("data-category");
      renderChips();
      renderDeals();
      writeStateToUrl();
    });
  });
}

function readStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.query = params.get("q") || "";
  const category = params.get("category");
  if (category && (category === "all" || CATEGORY_ORDER.indexOf(category) !== -1)) state.category = category;
  const store = params.get("store");
  if (store) state.store = store;
  const minDiscount = parseInt(params.get("minDiscount") || "0", 10);
  if ([0, 20, 40, 50].indexOf(minDiscount) !== -1) state.minDiscount = minDiscount;
  const signal = params.get("signal");
  if (signal && (signal === "all" || SIGNAL_LABELS[signal])) state.signal = signal;
  const sort = params.get("sort");
  if (sort && ["discount", "price-low", "price-high", "savings", "name"].indexOf(sort) !== -1) state.sort = sort;
  const view = params.get("view");
  if (view === "compare") state.view = "compare";
}

function writeStateToUrl() {
  const params = new URLSearchParams();
  if (state.query) params.set("q", state.query);
  if (state.category !== "all") params.set("category", state.category);
  if (state.store !== "all") params.set("store", state.store);
  if (state.minDiscount) params.set("minDiscount", String(state.minDiscount));
  if (state.signal !== "all") params.set("signal", state.signal);
  if (state.sort !== "discount") params.set("sort", state.sort);
  if (state.view === "compare") params.set("view", "compare");
  const query = params.toString();
  try {
    history.replaceState(null, "", query ? "?" + query : window.location.pathname);
  } catch (e) {
    // Some contexts (for example a file:// preview) do not allow rewriting
    // the URL; the filters themselves still work without it.
  }
}

function init() {
  readStateFromUrl();
  els.search.value = state.query;
  els.store.value = state.store;
  els.discount.value = String(state.minDiscount);
  els.signal.value = state.signal;
  els.sort.value = state.sort;
  renderChips();
  renderDeals();
  setView(state.view);

  els.search.addEventListener("input", () => {
    state.query = els.search.value.trim();
    renderDeals();
    writeStateToUrl();
  });
  els.store.addEventListener("change", () => {
    state.store = els.store.value;
    renderDeals();
    writeStateToUrl();
  });
  els.discount.addEventListener("change", () => {
    state.minDiscount = parseInt(els.discount.value, 10);
    renderDeals();
    writeStateToUrl();
  });
  els.signal.addEventListener("change", () => {
    state.signal = els.signal.value;
    renderDeals();
    writeStateToUrl();
  });
  els.sort.addEventListener("change", () => {
    state.sort = els.sort.value;
    renderDeals();
    writeStateToUrl();
  });
  els.tabAll.addEventListener("click", () => setView("all"));
  els.tabCompare.addEventListener("click", () => setView("compare"));
}

init();
