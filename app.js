/* =========================================================
   I AM CHEF – Premium Recipes
   Vanilla JS single-page app (hash/query navigation)
   ========================================================= */

(() => {
  'use strict';

  /* ---------- Constants & State ---------- */
  const RECIPES_URL = 'data/recipes.json';
  const PER_PAGE = 9;

  const state = {
    recipes: [],        // all recipes (loaded once)
    filtered: [],       // after search + filter
    page: 1,
    filter: 'all',
    query: '',
    loaded: false,
    currentRecipeId: null,
  };

  /* ---------- DOM refs ---------- */
  const els = {
    navbar: document.getElementById('navbar'),
    navLinks: document.getElementById('navLinks'),
    hamburger: document.getElementById('hamburger'),
    featuredGrid: document.getElementById('featuredGrid'),
    popularGrid: document.getElementById('popularGrid'),
    latestGrid: document.getElementById('latestGrid'),
    categoryGrid: document.getElementById('categoryGrid'),
    footerCategories: document.getElementById('footerCategories'),
    recipesGrid: document.getElementById('recipesGrid'),
    searchInput: document.getElementById('searchInput'),
    filterChips: document.getElementById('filterChips'),
    status: document.getElementById('status'),
    pagination: document.getElementById('pagination'),
    detailView: document.getElementById('detailView'),
    detailInner: document.getElementById('detailInner'),
    newsletterForm: document.getElementById('newsletterForm'),
    formNote: document.getElementById('formNote'),
    recipeJsonLd: document.getElementById('recipeJsonLd'),
    year: document.getElementById('year'),
  };

  /* ---------- Helpers ---------- */
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

  function escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function debounce(fn, wait = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  // Normalize fields gracefully (no invented data)
  function normalizeRecipe(raw) {
    const r = { ...raw };
    r.id = String(r.id ?? '');
    r.name = r.name || 'Untitled Recipe';
    r.category = r.category || 'Uncategorized';
    r.diet = r.diet || '';
    r.description = r.description || '';
    r.img = r.img || '';
    r.prep = r.prep || '';
    r.cook = r.cook || '';
    r.time = r.time || '';
    r.serves = r.serves || '';
    r.ingredients = Array.isArray(r.ingredients) ? r.ingredients : [];
    r.steps = Array.isArray(r.steps) ? r.steps : [];
    r.tips = Array.isArray(r.tips) ? r.tips : [];
    return r;
  }

  function dietClass(diet = '') {
    const d = diet.toLowerCase();
    if (d.includes('veg') && !d.includes('non')) return 'vegetarian';
    if (d.includes('non') || d.includes('meat') || d.includes('chicken') || d.includes('fish')) return 'non-vegetarian';
    return '';
  }

  /* =========================================================
     DATA LOADING (once per session)
     ========================================================= */
  let loadPromise = null;
  function loadRecipes() {
    if (loadPromise) return loadPromise;
    loadPromise = fetch(RECIPES_URL, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : (data.recipes || []);
        state.recipes = list.map(normalizeRecipe);
        state.loaded = true;
        return state.recipes;
      })
      .catch((err) => {
        console.error('[I AM CHEF] Failed to load recipes:', err);
        state.recipes = [];
        state.loaded = true;
        throw err;
      });
    return loadPromise;
  }

  /* =========================================================
     CARD RENDERING
     ========================================================= */
  function cardHTML(r) {
    const img = r.img || '';
    const alt = `${r.name} – ${r.category}`;
    const badge = r.category || 'Recipe';
    const desc = r.description || 'A delicious recipe from the I AM CHEF kitchen.';
    const meta = [];
    if (r.prep) meta.push(`<span title="Preparation time">⏱️ Prep ${escapeHtml(r.prep)}</span>`);
    if (r.cook) meta.push(`<span title="Cooking time">🔥 Cook ${escapeHtml(r.cook)}</span>`);
    if (r.serves) meta.push(`<span title="Servings">🍽️ ${escapeHtml(r.serves)}</span>`);

    return `
      <article class="card" data-id="${escapeHtml(r.id)}">
        <div class="card-media">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(alt)}"
               width="400" height="250" loading="lazy" decoding="async"
               onerror="this.onerror=null;this.src='https://via.placeholder.com/400x250/2a1450/e6b450?text=I+AM+CHEF';" />
          <span class="card-badge">${escapeHtml(badge)}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(r.name)}</h3>
          <p class="card-desc">${escapeHtml(desc)}</p>
          <div class="card-meta">${meta.join('')}</div>
          <div class="card-actions">
            <a href="?recipe=${encodeURIComponent(r.id)}" class="btn btn-primary" data-view="${escapeHtml(r.id)}">View Recipe</a>
          </div>
        </div>
      </article>`;
  }

  function renderGrid(el, list) {
    if (!el) return;
    if (!list.length) {
      el.innerHTML = '';
      return;
    }
    // Build with DocumentFragment to minimize DOM updates
    const frag = document.createDocumentFragment();
    const wrap = document.createElement('div');
    wrap.innerHTML = list.map(cardHTML).join('');
    while (wrap.firstChild) frag.appendChild(wrap.firstChild);
    el.innerHTML = '';
    el.appendChild(frag);
  }

  function renderSkeletons(el, count = 6) {
    if (!el) return;
    el.innerHTML = Array.from({ length: count }, () => '<div class="skeleton"></div>').join('');
  }

  /* =========================================================
     HOMEPAGE SECTIONS
     ========================================================= */
  function renderHomepageSections() {
    const all = state.recipes;
    if (!all.length) return;

    // Featured: first 4 with images
    const featured = all.slice(0, 4);
    renderGrid(els.featuredGrid, featured);

    // Popular: recipes flagged popular OR a deterministic slice
    const popular = all.filter(r => r.popular === true);
    renderGrid(els.popularGrid, popular.length ? popular.slice(0, 4) : all.slice(-4).reverse());

    // Latest: newest ids / last added
    const latest = [...all].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 4);
    renderGrid(els.latestGrid, latest);

    // Categories
    const categories = [...new Set(all.map(r => r.category).filter(Boolean))];
    const iconMap = {
      Breakfast: '🍳', Lunch: '🥪', Dinner: '🍽️', Chicken: '🍗',
      Vegetarian: '🥗', Desserts: '🍰', Snacks: '🍿', Beverages: '🥤',
      Seafood: '🦐', 'Healthy Food': '🥦',
    };
    els.categoryGrid.innerHTML = categories.map(cat => `
      <button class="category-card" data-category="${escapeHtml(cat)}" type="button">
        <span class="cat-icon" aria-hidden="true">${iconMap[cat] || '🍴'}</span>
        <h3>${escapeHtml(cat)}</h3>
      </button>`).join('');

    els.footerCategories.innerHTML = categories.map(cat =>
      `<li><a href="#recipes" data-category-link="${escapeHtml(cat)}">${escapeHtml(cat)}</a></li>`
    ).join('');
  }

  /* =========================================================
     SEARCH + FILTER + PAGINATION
     ========================================================= */
  function applyFilters(resetPage = true) {
    const q = state.query.trim().toLowerCase();
    const f = state.filter;

    state.filtered = state.recipes.filter(r => {
      // Filter chip
      if (f === 'vegetarian' && dietClass(r.diet) !== 'vegetarian') return false;
      if (f === 'non-vegetarian' && dietClass(r.diet) !== 'non-vegetarian') return false;
      if (f === 'popular' && r.popular !== true) return false;
      if (f === 'latest') {
        // latest = top 12 by id; handled naturally by sort below, but keep filter consistent
      }

      // Search query across name, ingredients, category, diet
      if (q) {
        const haystack = [
          r.name, r.category, r.diet,
          ...(r.ingredients || []),
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (f === 'latest') {
      state.filtered.sort((a, b) => Number(b.id) - Number(a.id));
    } else {
      state.filtered.sort((a, b) => Number(a.id) - Number(b.id));
    }

    if (resetPage) state.page = 1;
    renderRecipesPage();
  }

  function renderRecipesPage() {
    const total = state.filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;

    const start = (state.page - 1) * PER_PAGE;
    const pageItems = state.filtered.slice(start, start + PER_PAGE);

    // Status messages
    els.status.classList.remove('error');
    if (!state.loaded) {
      els.status.textContent = 'Loading recipes...';
    } else if (!total) {
      els.status.textContent = 'No recipes match your search. Try a different keyword or filter.';
    } else {
      els.status.textContent = `Showing ${start + 1}–${Math.min(start + PER_PAGE, total)} of ${total} recipes`;
    }

    renderGrid(els.recipesGrid, pageItems);
    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    const nav = els.pagination;
    if (!nav) return;
    if (totalPages <= 1) { nav.innerHTML = ''; return; }

    const btns = [];
    btns.push(`<button class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="Previous page">‹ Prev</button>`);

    // Show a window of page numbers
    const windowSize = 5;
    let startPage = Math.max(1, state.page - Math.floor(windowSize / 2));
    let endPage = Math.min(totalPages, startPage + windowSize - 1);
    if (endPage - startPage + 1 < windowSize) startPage = Math.max(1, endPage - windowSize + 1);

    if (startPage > 1) {
      btns.push(`<button class="page-btn" data-page="1">1</button>`);
      if (startPage > 2) btns.push(`<span class="page-btn" aria-hidden="true" style="border:0;background:none;pointer-events:none">…</span>`);
    }
    for (let p = startPage; p <= endPage; p++) {
      btns.push(`<button class="page-btn ${p === state.page ? 'active' : ''}" data-page="${p}" ${p === state.page ? 'aria-current="page"' : ''}>${p}</button>`);
    }
    if (endPage < totalPages) {
      if (endPage < totalPages - 1) btns.push(`<span class="page-btn" aria-hidden="true" style="border:0;background:none;pointer-events:none">…</span>`);
      btns.push(`<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`);
    }

    btns.push(`<button class="page-btn" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''} aria-label="Next page">Next ›</button>`);
    nav.innerHTML = btns.join('');
  }

  /* =========================================================
     RECIPE DETAIL VIEW (query-based, no external redirects)
     ========================================================= */
  function findRecipe(id) {
    return state.recipes.find(r => String(r.id) === String(id));
  }

  function openRecipeDetail(id) {
    const recipe = findRecipe(id);
    if (!recipe) {
      showDetailError(id);
      return;
    }
    state.currentRecipeId = String(recipe.id);
    renderDetail(recipe);
    updateJsonLd(recipe);
    document.title = `${recipe.name} | I AM CHEF – Premium Recipes`;
  }

  function showDetailError(id) {
    els.detailInner.innerHTML = `
      <div class="detail-top">
        <a href="#recipes" class="btn btn-ghost" data-back>← Back to Recipes</a>
      </div>
      <h1>Recipe Not Found</h1>
      <p class="detail-desc">We couldn't find a recipe with ID “${escapeHtml(id)}”. It may have been moved or removed.</p>
      <a href="#recipes" class="btn btn-primary" data-back>← Back to Recipes</a>`;
    els.detailView.hidden = false;
    document.body.style.overflow = 'hidden';
    document.title = 'Recipe Not Found | I AM CHEF';
    updateJsonLd(null);
  }

  function renderDetail(r) {
    const img = r.img || '';
    const alt = `${r.name} – ${r.category}`;
    const metaLine = [];
    if (r.prep) metaLine.push(`<div class="stat"><strong>${escapeHtml(r.prep)}</strong><span>Prep Time</span></div>`);
    if (r.cook) metaLine.push(`<div class="stat"><strong>${escapeHtml(r.cook)}</strong><span>Cook Time</span></div>`);
    if (r.time) metaLine.push(`<div class="stat"><strong>${escapeHtml(r.time)}</strong><span>Total Time</span></div>`);
    if (r.serves) metaLine.push(`<div class="stat"><strong>${escapeHtml(r.serves)}</strong><span>Servings</span></div>`);

    const ingredients = r.ingredients.length
      ? `<ul class="ingredients-list">${r.ingredients.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
      : `<p class="tips-box">Ingredients information is not available for this recipe.</p>`;

    const steps = r.steps.length
      ? `<ol class="steps-list">${r.steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`
      : `<p class="tips-box">Cooking instructions are not available for this recipe.</p>`;

    const tips = r.tips.length
      ? `<div class="detail-section"><h2>Cooking Tips</h2><ul class="tips-box">${r.tips.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul></div>`
      : '';

    // Related recipes: same category, exclude self
    const related = state.recipes
      .filter(x => String(x.id) !== String(r.id) && x.category === r.category)
      .slice(0, 3);

    const relatedHTML = related.length ? `
      <div class="related">
        <h2>Related Recipes</h2>
        <div class="recipe-grid">${related.map(cardHTML).join('')}</div>
      </div>` : '';

    els.detailInner.innerHTML = `
      <div class="detail-top">
        <a href="#recipes" class="btn btn-ghost" data-back>← Back to Recipes</a>
        <button class="btn btn-primary" id="printBtn" type="button">🖨️ Print Recipe</button>
      </div>
      <img class="detail-hero-img" src="${escapeHtml(img)}" alt="${escapeHtml(alt)}"
           width="900" height="506" loading="eager"
           onerror="this.onerror=null;this.src='https://via.placeholder.com/900x506/2a1450/e6b450?text=I+AM+CHEF';" />
      <h1>${escapeHtml(r.name)}</h1>
      <div class="detail-tags">
        <span class="tag">${escapeHtml(r.category)}</span>
        ${r.diet ? `<span class="tag">${escapeHtml(r.diet)}</span>` : ''}
      </div>
      ${r.description ? `<p class="detail-desc">${escapeHtml(r.description)}</p>` : ''}
      <div class="detail-stats">${metaLine.join('')}</div>
      <div class="detail-section"><h2>Ingredients</h2>${ingredients}</div>
      <div class="detail-section"><h2>Instructions</h2>${steps}</div>
      ${tips}
      ${relatedHTML}`;

    els.detailView.hidden = false;
    document.body.style.overflow = 'hidden';
    els.detailView.scrollTop = 0;

    const printBtn = qs('#printBtn', els.detailInner);
    if (printBtn) printBtn.addEventListener('click', () => window.print());
  }

  function closeDetail() {
    els.detailView.hidden = true;
    els.detailInner.innerHTML = '';
    document.body.style.overflow = '';
    state.currentRecipeId = null;
    document.title = 'I AM CHEF – Premium Recipes | Discover the Art of Cooking';
  }

  /* =========================================================
     JSON-LD structured data
     ========================================================= */
  function updateJsonLd(recipe) {
    if (!els.recipeJsonLd) return;
    if (!recipe) {
      els.recipeJsonLd.textContent = '';
      return;
    }
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: recipe.name,
      description: recipe.description || undefined,
      image: recipe.img ? [recipe.img] : undefined,
      recipeCategory: recipe.category || undefined,
      recipeCuisine: undefined,
      prepTime: isoDuration(recipe.prep),
      cookTime: isoDuration(recipe.cook),
      totalTime: isoDuration(recipe.time),
      recipeYield: recipe.serves || undefined,
      recipeIngredient: recipe.ingredients.length ? recipe.ingredients : undefined,
      recipeInstructions: recipe.steps.length
        ? recipe.steps.map(s => ({ '@type': 'HowToStep', text: s }))
        : undefined,
    };
    // Remove undefined keys
    Object.keys(data).forEach(k => data[k] === undefined && delete data[k]);
    els.recipeJsonLd.textContent = JSON.stringify(data);
  }

  function isoDuration(str) {
    if (!str) return undefined;
    const m = String(str).match(/(\d+)\s*(min|hour|hr|h|m)/i);
    if (!m) return undefined;
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    if (unit.startsWith('h')) return `PT${n}H`;
    return `PT${n}M`;
  }

  /* =========================================================
     ROUTING (URL query ?recipe=ID)
     ========================================================= */
  function getRecipeIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('recipe');
  }

  function setRecipeUrl(id) {
    const url = id ? `?recipe=${encodeURIComponent(id)}` : window.location.pathname;
    window.history.pushState({ recipe: id || null }, '', url);
  }

  function handleRoute() {
    const id = getRecipeIdFromUrl();
    if (id) {
      // Ensure data loaded before showing detail
      if (state.loaded) {
        openRecipeDetail(id);
      } else {
        loadRecipes().then(() => openRecipeDetail(id)).catch(() => showDetailError(id));
      }
    } else {
      closeDetail();
    }
  }

  /* =========================================================
     NAV / MOBILE MENU / ACTIVE SECTION
     ========================================================= */
  function setupNav() {
    const toggle = (open) => {
      els.navLinks.classList.toggle('open', open);
      els.hamburger.setAttribute('aria-expanded', String(open));
      els.hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    els.hamburger.addEventListener('click', () => {
      toggle(!els.navLinks.classList.contains('open'));
    });

    // Close menu after selecting a link
    els.navLinks.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (a) toggle(false);
    });

    // Active section highlighting via IntersectionObserver
    const sections = qsa('section[id]');
    const linkMap = new Map();
    qsa('.nav-link').forEach(a => linkMap.set(a.dataset.nav, a));

    if ('IntersectionObserver' in window && sections.length) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            if (linkMap.has(id)) {
              qsa('.nav-link').forEach(a => a.classList.remove('active'));
              linkMap.get(id).classList.add('active');
            }
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
      sections.forEach(s => obs.observe(s));
    }
  }

  /* =========================================================
     EVENT WIRING
     ========================================================= */
  function setupEvents() {
    // Search (debounced)
    els.searchInput.addEventListener('input', debounce((e) => {
      state.query = e.target.value;
      applyFilters(true);
      // If user is in detail view, close it
      if (!els.detailView.hidden) closeDetail();
      document.getElementById('recipes').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 300));

    // Filter chips
    els.filterChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      qsa('.chip', els.filterChips).forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      state.filter = btn.dataset.filter;
      applyFilters(true);
    });

    // Pagination (event delegation)
    els.pagination.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-page]');
      if (!btn || btn.disabled) return;
      const page = Number(btn.dataset.page);
      if (!page || page === state.page) return;
      state.page = page;
      renderRecipesPage();
      document.getElementById('recipes').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Category cards -> jump to recipes with that category
    els.categoryGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-category]');
      if (!card) return;
      const cat = card.dataset.category;
      // Reset filters, set query to category
      state.filter = 'all';
      state.query = cat;
      els.searchInput.value = cat;
      qsa('.chip', els.filterChips).forEach(c => c.classList.toggle('active', c.dataset.filter === 'all'));
      applyFilters(true);
      document.getElementById('recipes').scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (!els.detailView.hidden) closeDetail();
    });

    // Footer category links
    els.footerCategories.addEventListener('click', (e) => {
      const a = e.target.closest('[data-category-link]');
      if (!a) return;
      const cat = a.dataset.categoryLink;
      state.filter = 'all';
      state.query = cat;
      els.searchInput.value = cat;
      qsa('.chip', els.filterChips).forEach(c => c.classList.toggle('active', c.dataset.filter === 'all'));
      applyFilters(true);
      if (!els.detailView.hidden) closeDetail();
    });

    // View Recipe buttons (delegated) — open detail view & push URL
    document.addEventListener('click', (e) => {
      const viewBtn = e.target.closest('[data-view]');
      if (viewBtn) {
        e.preventDefault();
        const id = viewBtn.dataset.view;
        setRecipeUrl(id);
        openRecipeDetail(id);
        return;
      }
      const backBtn = e.target.closest('[data-back]');
      if (backBtn) {
        e.preventDefault();
        // Remove query param
        setRecipeUrl(null);
        closeDetail();
        document.getElementById('recipes').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    // Newsletter (no backend) — friendly confirmation
    els.newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = qs('#email').value.trim();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      els.formNote.textContent = valid
        ? 'Thanks for subscribing! You will hear from I AM CHEF soon.'
        : 'Please enter a valid email address.';
      if (valid) els.newsletterForm.reset();
    });

    // Browser back/forward
    window.addEventListener('popstate', handleRoute);

    // Hash navigation: if clicking #recipes while detail open, close it
    window.addEventListener('hashchange', () => {
      const id = getRecipeIdFromUrl();
      if (!id && !els.detailView.hidden) closeDetail();
    });

    // Keyboard: Escape closes detail
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.detailView.hidden) {
        setRecipeUrl(null);
        closeDetail();
      }
    });

    // Smooth scroll for Explore Recipes (native CSS scroll-behavior + anchor)
    const exploreBtn = document.getElementById('exploreBtn');
    if (exploreBtn) {
      exploreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('recipes').scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (!els.detailView.hidden) closeDetail();
      });
    }
  }

  /* =========================================================
     INIT
     ========================================================= */
  async function init() {
    els.year.textContent = new Date().getFullYear();
    setupNav();
    setupEvents();

    // Show skeletons while loading
    renderSkeletons(els.recipesGrid, 6);
    renderSkeletons(els.featuredGrid, 4);
    renderSkeletons(els.popularGrid, 4);
    renderSkeletons(els.latestGrid, 4);
    els.status.textContent = 'Loading recipes...';

    try {
      await loadRecipes();
    } catch (err) {
      els.status.textContent = 'Unable to load recipes right now. Please refresh the page.';
      els.status.classList.add('error');
      els.recipesGrid.innerHTML = '';
      els.featuredGrid.innerHTML = '';
      els.popularGrid.innerHTML = '';
      els.latestGrid.innerHTML = '';
      return;
    }

    renderHomepageSections();
    applyFilters(true);

    // Handle direct recipe link (refresh or shared URL)
    handleRoute();
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
