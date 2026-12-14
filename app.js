(function () {
  "use strict";

  const STATE = {
    all: [],
    filtered: [],
    category: "All",
    query: "",
    page: 1,
    perPage: 8,
    favorites: new Set(JSON.parse(localStorage.getItem("iamchef:favs") || "[]")),
    recipeCache: null,
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Safe DOM helpers ---------- */
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") node.textContent = v;
      else if (k === "class") node.className = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else if (k === "dataset") Object.assign(node.dataset, v);
      else if (v === true) node.setAttribute(k, "");
      else if (v !== false && v != null) node.setAttribute(k, v);
    }
    (Array.isArray(children) ? children : [children]).forEach((c) => {
      if (c == null) return;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  /* ---------- Single shared fetch (no duplicate requests) ---------- */
  let recipesPromise = null;
  function loadRecipes() {
    if (!recipesPromise) {
      recipesPromise = fetch("data/recipes.json", { cache: "force-cache" })
        .then((r) => {
          if (!r.ok) throw new Error("Failed to load recipes");
          return r.json();
        })
        .then((data) => {
          const list = Array.isArray(data) ? data : (data.recipes || []);
          return list.filter(validateRecipe);
        });
    }
    return recipesPromise;
  }

  function validateRecipe(r) {
    return r && typeof r === "object" && r.id != null && typeof r.name === "string" && r.name.trim();
  }

  /* ---------- Favorites ---------- */
  function toggleFavorite(id) {
    if (STATE.favorites.has(id)) STATE.favorites.delete(id);
    else STATE.favorites.add(id);
    localStorage.setItem("iamchef:favs", JSON.stringify([...STATE.favorites]));
    renderAll();
  }

  /* ---------- Card factory ---------- */
  function buildCard(recipe) {
    const id = recipe.id;
    const img = el("img", {
      src: recipe.image || "assets/images/placeholder.webp",
      alt: recipe.name,
      width: 400,
      height: 250,
      loading: "lazy",
      decoding: "async",
    });
    img.addEventListener("error", () => { img.src = "assets/images/placeholder.webp"; }, { once: true });

    const fav = el("button", {
      class: "fav-btn",
      type: "button",
      "aria-label": STATE.favorites.has(id) ? "Remove from favorites" : "Add to favorites",
      "aria-pressed": String(STATE.favorites.has(id)),
      text: STATE.favorites.has(id) ? "♥" : "♡",
      onClick: (e) => { e.preventDefault(); e.stopPropagation(); toggleFavorite(id); },
    });

    const media = el("div", { class: "card-media" }, [img, fav]);
    const body = el("div", { class: "card-body" }, [
      el("h3", { class: "card-title", text: recipe.name }),
      el("div", { class: "card-meta" }, [
        recipe.category && el("span", { class: "tag", text: recipe.category }),
        recipe.diet && el("span", { class: "tag", text: recipe.diet }),
        recipe.totalTime && el("span", { text: `⏱ ${recipe.totalTime}` }),
      ]),
      el("p", { class: "card-desc", text: recipe.description || "" }),
      el("div", { class: "card-actions" }, [
        el("a", { class: "read-more", href: `recipe.html?id=${encodeURIComponent(id)}`, text: "Read More" }),
      ]),
    ]);

    return el("article", { class: "card" }, [media, body]);
  }

  /* ---------- Filtering + pagination ---------- */
  function applyFilters() {
    const q = STATE.query.trim().toLowerCase();
    STATE.filtered = STATE.all.filter((r) => {
      const matchesCat =
        STATE.category === "All" ||
        (r.category && r.category.toLowerCase() === STATE.category.toLowerCase()) ||
        (r.diet && r.diet.toLowerCase() === STATE.category.toLowerCase()) ||
        (r.cuisine && r.cuisine.toLowerCase() === STATE.category.toLowerCase());
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.cuisine || "").toLowerCase().includes(q) ||
        (r.diet || "").toLowerCase().includes(q) ||
        (Array.isArray(r.ingredients) && r.ingredients.some((i) => String(i).toLowerCase().includes(q)))
      );
    });
    const totalPages = Math.max(1, Math.ceil(STATE.filtered.length / STATE.perPage));
    if (STATE.page > totalPages) STATE.page = totalPages;
    if (STATE.page < 1) STATE.page = 1;
  }

  function renderRecipes() {
    const grid = $("#recipeGrid");
    if (!grid) return;
    grid.replaceChildren();

    const start = (STATE.page - 1) * STATE.perPage;
    const pageItems = STATE.filtered.slice(start, start + STATE.perPage);

    if (pageItems.length === 0) {
      $("#noResults").hidden = false;
    } else {
      $("#noResults").hidden = true;
    }

    const frag = document.createDocumentFragment();
    pageItems.forEach((r) => frag.appendChild(buildCard(r)));
    grid.appendChild(frag);

    const count = $("#recipesCount");
    if (count) count.textContent = `${STATE.filtered.length} recipe${STATE.filtered.length === 1 ? "" : "s"} found`;

    renderPagination();
  }

  function renderPagination() {
    const nav = $("#pagination");
    if (!nav) return;
    nav.replaceChildren();
    const totalPages = Math.max(1, Math.ceil(STATE.filtered.length / STATE.perPage));
    if (totalPages <= 1) return;

    const addBtn = (label, opts = {}) => {
      const b = el("button", { type: "button", text: label, ...opts.attrs });
      if (opts.disabled) b.disabled = true;
      if (opts.current) b.setAttribute("aria-current", "page");
      if (opts.onClick) b.addEventListener("click", opts.onClick);
      nav.appendChild(b);
    };

    addBtn("‹ Prev", {
      disabled: STATE.page === 1,
      onClick: () => { STATE.page--; renderRecipes(); scrollToRecipes(); },
    });

    for (let i = 1; i <= totalPages; i++) {
      if (totalPages > 7 && i !== 1 && i !== totalPages && Math.abs(i - STATE.page) > 1) {
        if (nav.lastChild && nav.lastChild.textContent !== "…") {
          nav.appendChild(el("span", { text: "…", style: "padding:.6rem" }));
        }
        continue;
      }
      addBtn(String(i), {
        current: i === STATE.page,
        onClick: () => { STATE.page = i; renderRecipes(); scrollToRecipes(); },
      });
    }

    addBtn("Next ›", {
      disabled: STATE.page === totalPages,
      onClick: () => { STATE.page++; renderRecipes(); scrollToRecipes(); },
    });
  }

  function scrollToRecipes() {
    const section = $("#recipes");
    if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderFeatured() {
    const grid = $("#featuredGrid");
    if (!grid) return;
    const featured = STATE.all.slice(0, 4);
    grid.replaceChildren(...featured.map(buildCard));
  }

  function renderFavorites() {
    const grid = $("#favoritesGrid");
    if (!grid) return;
    const favs = STATE.all.filter((r) => STATE.favorites.has(r.id));
    grid.replaceChildren(...favs.map(buildCard));
    const empty = $("#noFavorites");
    if (empty) empty.hidden = favs.length > 0;
  }

  function renderCategories() {
    const wrap = $("#categoryChips");
    if (!wrap) return;
    const cats = ["All", "Vegetarian", "Non-Vegetarian", "Breakfast", "Lunch", "Dinner", "Desserts", "Snacks", "Drinks", "Indian", "Italian", "Chinese", "Healthy Food"];
    wrap.replaceChildren(
      ...cats.map((c) =>
        el("button", {
          class: "chip",
          type: "button",
          text: c,
          "aria-pressed": String(STATE.category === c),
          onClick: () => {
            STATE.category = c;
            STATE.page = 1;
            applyFilters();
            renderCategories();
            renderRecipes();
            const recipesSection = $("#recipes");
            if (recipesSection) recipesSection.scrollIntoView({ behavior: "smooth" });
          },
        })
      )
    );
  }

  function renderAll() {
    renderFeatured();
    renderFavorites();
    renderRecipes();
  }

  /* ---------- UI wiring ---------- */
  function setupNav() {
    const toggle = $(".nav-toggle");
    const nav = $("#primary-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  function setupSearch() {
    const toggle = $("#searchToggle");
    const bar = $("#searchBar");
    const input = $("#searchInput");
    const clear = $("#clearSearch");
    if (!toggle || !bar || !input) return;

    toggle.addEventListener("click", () => {
      bar.hidden = !bar.hidden;
      if (!bar.hidden) input.focus();
    });

    let debounceTimer;
    input.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        STATE.query = input.value;
        STATE.page = 1;
        applyFilters();
        renderRecipes();
        const recipesSection = $("#recipes");
        if (recipesSection && input.value) recipesSection.scrollIntoView({ behavior: "smooth" });
      }, 200);
    });

    if (clear) {
      clear.addEventListener("click", () => {
        input.value = "";
        STATE.query = "";
        STATE.page = 1;
        applyFilters();
        renderRecipes();
        input.focus();
      });
    }
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", async () => {
    const yearEl = $("#year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    setupNav();
    setupSearch();

    try {
      STATE.all = await loadRecipes();
      const statEl = $("#statRecipes");
      if (statEl) statEl.textContent = String(STATE.all.length);

      applyFilters();
      renderCategories();
      renderAll();
    } catch (err) {
      console.error(err);
      const grid = $("#recipeGrid");
      if (grid) {
        grid.appendChild(el("p", {
          class: "empty-state",
          text: "Unable to load recipes right now. Please refresh the page.",
        }));
      }
    }
  });
})();
