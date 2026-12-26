/* PulsePlate — Shared State & UI Helpers for All Demo Pages */
window.PulsePlate = (function () {
  const DATA = window.PULSEPLATE_DATA;
  const STORAGE_KEY = "pulseplate_demo_state_v1";
  const SLOTS = ["breakfast", "lunch", "dinner", "snack"];
  const SLOT_LABELS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
  const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  function buildDefaultWeekPlan(goal) {
    const plan = {};
    DATA.days.forEach((_, dayIdx) => {
      plan[dayIdx] = {};
      SLOTS.forEach((slot) => {
        const pool = DATA.mealPool[slot];
        const matching = pool.filter((m) => m.tags.includes(goal));
        const list = matching.length ? matching : pool;
        plan[dayIdx][slot] = list[dayIdx % list.length].id;
      });
    });
    return plan;
  }

  function createInitialState() {
    return {
      user: { loggedIn: false, name: "Demo Member", email: "demo@pulseplate.app" },
      profile: { weight: 76, height: 176, age: 28, sex: "male", activity: 1.55, goal: "cut", bodyFat: 18.9, formula: "mifflin" },
      selectedDay: 0,
      waterMl: 2000,
      workouts: JSON.parse(JSON.stringify(DATA.defaultWorkouts)),
      weekPlan: buildDefaultWeekPlan("cut"),
      eatenMeals: {},
      checkedGroceries: {},
      metric: "weight",
      billing: "monthly",
      progress: JSON.parse(JSON.stringify(DATA.progressSeries)),
      prs: JSON.parse(JSON.stringify(DATA.defaultPRs || [])),
      bmrHistory: JSON.parse(JSON.stringify(DATA.defaultBmrHistory || [])),
      cart: [],
      clients: JSON.parse(JSON.stringify(DATA.coachClients || [])),
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return Object.assign(createInitialState(), parsed);
    } catch {
      return createInitialState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function resetState() {
    state = createInitialState();
    saveState();
    return state;
  }

  function showToast(msg) {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function openModal(title, html) {
    const backdrop = document.getElementById("modalBackdrop");
    if (!backdrop) return;
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = html;
    backdrop.classList.add("open");
  }

  function closeModal() {
    const backdrop = document.getElementById("modalBackdrop");
    if (backdrop) backdrop.classList.remove("open");
  }

  function computeMetabolics(p) {
    const goalCfg = DATA.goals[p.goal] || DATA.goals.cut;
    const weight = Math.max(35, Number(p.weight) || 76);
    const height = Math.max(130, Number(p.height) || 176);
    const age = Math.max(14, Number(p.age) || 28);
    const activity = Number(p.activity) || 1.55;
    const bf = Number(p.bodyFat);
    const useKatch = p.formula === "katch" && bf > 3 && bf < 60;
    const lbm = useKatch ? weight * (1 - bf / 100) : null;
    const mifflin = 10 * weight + 6.25 * height - 5 * age + (p.sex === "male" ? 5 : -161);
    const bmr = Math.round(useKatch ? 370 + 21.6 * lbm : mifflin);
    const tdee = Math.round(bmr * activity);
    const tef = Math.round(tdee * 0.1);
    const activityBurn = Math.max(0, tdee - bmr - tef);
    const kcal = Math.max(1200, Math.round((tdee + goalCfg.calorieOffset) / 10) * 10);
    return {
      bmr,
      tef,
      activityBurn,
      tdee,
      lbm: lbm ? lbm.toFixed(1) : null,
      formulaUsed: useKatch ? "Katch-McArdle" : "Mifflin-St Jeor",
      kcal,
      protein: Math.round((kcal * goalCfg.proteinPct) / 4),
      carbs: Math.round((kcal * goalCfg.carbsPct) / 4),
      fat: Math.round((kcal * goalCfg.fatPct) / 9),
      waterMl: goalCfg.waterTargetMl,
      goalCfg,
    };
  }

  function computeTargets(p) {
    return computeMetabolics(p);
  }

  function updateCartBadge() {
    const count = (state.cart || []).reduce((s, item) => s + item.qty, 0);
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = count;
    });
  }

  function addToCart(productId) {
    const prod = (DATA.products || []).find((p) => p.id === productId);
    if (!prod) return;
    if (!Array.isArray(state.cart)) state.cart = [];
    const existing = state.cart.find((i) => i.id === productId);
    if (existing) existing.qty += 1;
    else state.cart.push({ id: prod.id, name: prod.name, price: prod.price, qty: 1 });
    saveState();
    updateCartBadge();
    showToast(`Added ${prod.name} to bag`);
  }

  function openCartModal() {
    const cart = state.cart || [];
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const html = cart.length
      ? `${cart
          .map(
            (i) => `
          <div class="cart-row">
            <div><strong>${i.name}</strong><div style="font-size:12px; color:var(--ink-muted)">$${i.price} × ${i.qty}</div></div>
            <div style="display:flex; align-items:center; gap:8px">
              <strong>$${i.price * i.qty}</strong>
              <button type="button" class="btn btn-ghost btn-sm" style="padding:3px 9px" data-remove-cart="${i.id}">×</button>
            </div>
          </div>`
          )
          .join("")}
        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-top:1px solid var(--line); margin-top:8px">
          <span>Estimated Total</span>
          <strong style="font-family:var(--font-display); font-size:22px">$${total}</strong>
        </div>
        <button type="button" class="btn btn-accent btn-block" id="mockCartCheckoutBtn">Checkout (Demo Preview)</button>`
      : `<p style="font-size:14px; color:var(--ink-muted)">Your demo bag is empty. Add PulsePlate gear or fuel kits from the storefront.</p>`;
    openModal("Your PulsePlate Bag", html);
  }

  function initReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
  }

  function findMeal(slot, id) {
    return DATA.mealPool[slot].find((m) => m.id === id) || DATA.mealPool[slot][0];
  }

  function getDayTotals(dayIdx) {
    const day = state.weekPlan[dayIdx] || {};
    return SLOTS.reduce(
      (acc, slot) => {
        const meal = findMeal(slot, day[slot]);
        acc.kcal += meal.kcal;
        acc.protein += meal.protein;
        acc.carbs += meal.carbs;
        acc.fat += meal.fat;
        return acc;
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  function openGroceryModal() {
    const grouped = {};
    DATA.days.forEach((_, dIdx) => {
      SLOTS.forEach((slot) => {
        const meal = findMeal(slot, state.weekPlan[dIdx][slot]);
        meal.ingredients.forEach((ing) => {
          if (!grouped[ing.cat]) grouped[ing.cat] = {};
          if (!grouped[ing.cat][ing.item]) grouped[ing.cat][ing.item] = { count: 0, sampleQty: ing.qty };
          grouped[ing.cat][ing.item].count += 1;
        });
      });
    });

    const html = `
      <p style="font-size:13.5px; color:var(--ink-muted); margin-bottom:10px">
        Auto-aggregated from all 28 planned meals this week (${DATA.goals[state.profile.goal].label}).
      </p>
      ${Object.entries(grouped)
        .map(
          ([cat, items]) => `
            <div class="grocery-cat">
              <h4>${cat}</h4>
              ${Object.entries(items)
                .map(([name, info]) => {
                  const id = `${cat}:${name}`;
                  const checked = !!state.checkedGroceries[id];
                  return `
                    <div class="grocery-item ${checked ? "checked" : ""}">
                      <label>
                        <input type="checkbox" data-grocery-key="${id}" ${checked ? "checked" : ""} />
                        <span>${name}</span>
                      </label>
                      <small style="color:var(--ink-muted)">${info.count}× (${info.sampleQty})</small>
                    </div>
                  `;
                })
                .join("")}
            </div>
          `
        )
        .join("")}
      <div style="margin-top:18px; display:flex; gap:10px; justify-content:flex-end">
        <button type="button" class="btn btn-ghost btn-sm" id="clearGroceryBtn">Uncheck All</button>
        <button type="button" class="btn btn-primary btn-sm" id="copyGroceryBtn">Copy List</button>
      </div>
    `;
    openModal("Weekly Grocery List", html);
  }

  function initChrome() {
    const mobileBtn = document.getElementById("mobileMenuBtn");
    const nav = document.getElementById("navLinks");
    if (mobileBtn && nav) {
      mobileBtn.addEventListener("click", () => {
        const open = nav.classList.toggle("open");
        mobileBtn.setAttribute("aria-expanded", String(open));
      });
    }

    const backdrop = document.getElementById("modalBackdrop");
    const closeBtn = document.getElementById("modalCloseBtn");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
      });
    }

    const nlForm = document.getElementById("newsletterForm");
    if (nlForm) {
      nlForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const emailInput = document.getElementById("newsletterEmail");
        const email = emailInput.value.trim();
        emailInput.value = "";
        showToast(`Subscribed ${email} (demo preview)`);
      });
    }

    const loginBtn = document.getElementById("navAuthBtn");
    if (loginBtn && state.user?.loggedIn) {
      loginBtn.textContent = state.user.name.split(" ")[0] || "Account";
    }

    document.addEventListener("click", (e) => {
      const addCartBtn = e.target.closest("[data-add-cart]");
      if (addCartBtn) {
        addToCart(addCartBtn.dataset.addCart);
        return;
      }
      const openCartBtn = e.target.closest("[data-open-cart]");
      if (openCartBtn) {
        openCartModal();
        return;
      }
      const rmCart = e.target.closest("[data-remove-cart]");
      if (rmCart) {
        state.cart = (state.cart || []).filter((i) => i.id !== rmCart.dataset.removeCart);
        saveState();
        updateCartBadge();
        openCartModal();
        return;
      }
      if (e.target.id === "mockCartCheckoutBtn") {
        state.cart = [];
        saveState();
        updateCartBadge();
        closeModal();
        showToast("Order simulated! (Demo checkout)");
        return;
      }
      if (e.target.id === "clearGroceryBtn") {
        state.checkedGroceries = {};
        saveState();
        openGroceryModal();
      } else if (e.target.id === "copyGroceryBtn") {
        const lines = [];
        document.querySelectorAll(".grocery-item span").forEach((s) => lines.push(`- ${s.textContent}`));
        navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
        showToast("Grocery list copied to clipboard");
      }
    });

    document.addEventListener("change", (e) => {
      if (e.target.matches("[data-grocery-key]")) {
        const key = e.target.dataset.groceryKey;
        state.checkedGroceries[key] = e.target.checked;
        e.target.closest(".grocery-item").classList.toggle("checked", e.target.checked);
        saveState();
      }
    });

    updateCartBadge();
    initReveal();
  }

  return {
    DATA,
    SLOTS,
    SLOT_LABELS,
    FULL_DAYS,
    getState: () => state,
    saveState,
    resetState,
    buildDefaultWeekPlan,
    computeMetabolics,
    computeTargets,
    findMeal,
    getDayTotals,
    addToCart,
    openCartModal,
    updateCartBadge,
    showToast,
    openModal,
    closeModal,
    openGroceryModal,
    initChrome,
    initReveal,
  };
})();
