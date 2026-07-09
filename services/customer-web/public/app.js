/* ═══════════════════════════════════════════
   RAGHAVENDRA MEDICALS — CUSTOMER APP JS
   Premium SPA with routing, cart, auth, orders
   Apollo-inspired quantity steppers & Rx flow
   ═══════════════════════════════════════════ */

const API_HOST = window.location.hostname;
const API = `http://${API_HOST}:4000/api`;
const API_ORIGIN = `http://${API_HOST}:4000`;
function medImgUrl(url) { if (!url) return ''; return url.startsWith('/uploads') ? API_ORIGIN + url : url; }

/* ── State ── */
const state = {
  token: localStorage.getItem("rm_token") || null,
  user: JSON.parse(localStorage.getItem("rm_user") || "null"),
  cart: JSON.parse(localStorage.getItem("rm_cart") || "[]"),
  currentPage: "home",
  medicines: [],
  banners: [],
  categories: [],
  doctorStatus: null,
  healthServices: [],
  stores: [],
  carouselIndex: 0,
  carouselTimer: null
};

/* ── Helpers ── */
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (state.token) headers["Authorization"] = `Bearer ${state.token}`;
  if (!(opts.body instanceof FormData)) headers["Content-Type"] = "application/json";
  return fetch(`${API}${path}`, {
    ...opts,
    headers,
    body: opts.body instanceof FormData ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined
  }).then(async r => {
    if (r.status === 401) {
      state.token = null;
      state.user = null;
      localStorage.removeItem("rm_token");
      localStorage.removeItem("rm_user");
      renderAccount();
      navigate("account");
      throw { message: "Session expired. Please log in again." };
    }
    const res = await r.json();
    // New API format wraps data in { success: true, data: ... }
    if (res && res.success !== undefined) {
      if (!res.success) throw res;
      return res.data;
    }
    // Handle error responses
    if (!r.ok) throw res;
    // Fallback for endpoints returning direct arrays/objects
    return res;
  });
}

function toast(msg, type = "") {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast" + (type ? ` ${type}` : "");
  setTimeout(() => el.classList.add("show"), 10);
  setTimeout(() => el.classList.remove("show"), 2800);
}

function saveCart() {
  localStorage.setItem("rm_cart", JSON.stringify(state.cart));
  updateCartBadge();
}

function updateCartBadge() {
  const count = state.cart.reduce((s, i) => s + i.qty, 0);
  const b1 = $("#cartBadge");
  const b2 = $("#navCartBadge");
  if (b1) b1.textContent = count;
  if (b2) { b2.textContent = count; b2.style.display = count > 0 ? "flex" : "none"; }
}

function formatPrice(n) { return `₹${Number(n).toFixed(0)}`; }

function discountPct(price, discountPrice) {
  if (!price || price <= discountPrice) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

function stockLabel(qty) {
  if (qty <= 0) return `<span class="med-stock out-of-stock">Out of Stock</span>`;
  if (qty <= 10) return `<span class="med-stock low-stock">Only ${qty} left</span>`;
  return `<span class="med-stock in-stock">In Stock</span>`;
}

function getCategoryIcon(cat) {
  const icons = {
    "Cold & Fever": "🤧", "Pain Relief": "💊", "Antibiotic": "🧬",
    "Digestive Care": "🫁", "Vitamins & Supplements": "💪", "Diabetes Care": "🩸",
    "Allergy": "🌿", "Skin Care": "🧴", "Heart & BP": "❤️",
    "Ayurvedic": "🌱", "Respiratory": "🫁"
  };
  return icons[cat] || "💊";
}

/* ── Navigation ── */
function navigate(page) {
  state.currentPage = page;
  $$(".page").forEach(p => p.classList.remove("active"));
  const pageEl = $(`#page-${page}`);
  if (pageEl) pageEl.classList.add("active");

  $$(".nav-item").forEach(n => {
    n.classList.toggle("active", n.dataset.nav === page);
  });

  // Scroll to top
  window.scrollTo(0, 0);

  // Page-specific loading
  if (page === "search") loadSearchPage();
  if (page === "cart") renderCart();
  if (page === "orders") loadOrders();
  if (page === "account") renderAccount();

  // Sync cart details to prescription page
  if (page === "prescription") {
    const rxPlaceOrderCheck = $("#rxPlaceOrderCheck");
    const rxPlaceOrderLabel = $("#rxPlaceOrderLabel");
    const rxDeliveryFields = $("#rxDeliveryFields");
    const rxDeliveryAddress = $("#rxDeliveryAddress");
    const rxDeliveryArea = $("#rxDeliveryArea");

    if (state.cart.length > 0) {
      if (rxPlaceOrderCheck) {
        rxPlaceOrderCheck.checked = true;
        rxPlaceOrderCheck.disabled = true;
        rxPlaceOrderCheck.style.display = "none";
      }
      if (rxPlaceOrderLabel) {
        rxPlaceOrderLabel.textContent = "Place order for cart items with this prescription";
      }
      if (rxDeliveryFields) {
        rxDeliveryFields.style.display = "block";
      }
      if (rxDeliveryAddress) {
        rxDeliveryAddress.value = $("#deliveryAddress")?.value || state.user?.address || "";
      }
      if (rxDeliveryArea) {
        rxDeliveryArea.value = $("#deliveryArea")?.value || "Thirupapuliyur";
      }
    } else {
      if (rxPlaceOrderCheck) {
        rxPlaceOrderCheck.checked = false;
        rxPlaceOrderCheck.disabled = false;
        rxPlaceOrderCheck.style.display = "block";
      }
      if (rxPlaceOrderLabel) {
        rxPlaceOrderLabel.textContent = "Place an order from this prescription without selecting medicines.";
      }
      if (rxDeliveryFields) {
        rxDeliveryFields.style.display = "none";
      }
      if (rxDeliveryAddress) {
        rxDeliveryAddress.value = state.user?.address || "";
      }
      if (rxDeliveryArea) {
        rxDeliveryArea.value = "Thirupapuliyur";
      }
    }
  }
}

// Nav click handlers
document.addEventListener("click", e => {
  const nav = e.target.closest("[data-nav]");
  if (nav) {
    e.preventDefault();
    navigate(nav.dataset.nav);
  }
});

/* ══════════════════════════════
   HOME PAGE
   ══════════════════════════════ */

async function loadHomePage() {
  await Promise.all([
    loadBanners(),
    loadDoctorStatus(),
    loadCategories(),
    loadHealthServices(),
    loadFeaturedMedicines(),
    loadStores()
  ]);
}

/* ── Banners ── */
async function loadBanners() {
  try {
    state.banners = await api("/public/banners");
    if (!Array.isArray(state.banners)) state.banners = [];
    renderBanners();
  } catch (err) {
    console.error("loadBanners:", err);
  }
}

function renderBanners() {
  const track = $("#carouselTrack");
  const dots = $("#carouselDots");
  if (!track || !state.banners.length) return;

  track.innerHTML = state.banners.map(b => `
    <div class="carousel-slide">
      <img src="${b.imageUrl}" alt="${b.title}" loading="lazy" onerror="this.style.display='none'" />
      <div class="carousel-content">
        <h3>${b.title}</h3>
        <p>${b.description || ""}</p>
      </div>
    </div>
  `).join("");

  dots.innerHTML = state.banners.map((_, i) =>
    `<button class="carousel-dot${i === 0 ? " active" : ""}" data-idx="${i}"></button>`
  ).join("");

  dots.addEventListener("click", e => {
    if (e.target.dataset.idx !== undefined) slideCarousel(Number(e.target.dataset.idx));
  });

  startCarouselAuto();
}

function slideCarousel(idx) {
  state.carouselIndex = idx;
  const track = $("#carouselTrack");
  if (track) track.style.transform = `translateX(-${idx * 100}%)`;
  $$(".carousel-dot").forEach((d, i) => d.classList.toggle("active", i === idx));
}

function startCarouselAuto() {
  clearInterval(state.carouselTimer);
  state.carouselTimer = setInterval(() => {
    const next = (state.carouselIndex + 1) % (state.banners.length || 1);
    slideCarousel(next);
  }, 4000);
}

/* ── Doctor Status ── */
async function loadDoctorStatus() {
  try {
    state.doctorStatus = await api("/public/doctor-status");
    renderDoctorStatus();
  } catch (err) {
    console.error("loadDoctorStatus:", err);
  }
}

function renderDoctorStatus() {
  const card = $("#doctorCard");
  const bentoTitle = $("#doctorBentoTitle");
  if (!card || !state.doctorStatus) return;
  const d = state.doctorStatus;
  const isActive = d.active === true;
  
  if (bentoTitle) {
    bentoTitle.textContent = isActive ? "Doctor is Available" : "Doctor is Away";
  }

  card.innerHTML = `
    <div class="doctor-bento-card">
      <div class="dr-avatar">👨‍⚕️</div>
      <div class="dr-info">
        <div class="dr-name">${d.doctorName || "Dr. Ravi Kumar"}</div>
        <div class="dr-status-pill ${isActive ? "available" : "unavailable"}">
          ${isActive ? "● Available Now" : "● Offline"}
        </div>
      </div>
    </div>
  `;
}

/* ── Categories ── */
async function loadCategories() {
  try {
    state.categories = await api("/public/categories");
    if (!Array.isArray(state.categories)) state.categories = [];
    renderCategories();
  } catch (err) {
    console.error("loadCategories:", err);
  }
}

function renderCategories() {
  const scroll = $("#categoryScroll");
  if (!scroll) return;
  scroll.innerHTML = `<div class="cat-chip" data-cat=""><span class="cat-chip-icon">🏷️</span><span class="cat-chip-name">All</span></div>` +
    state.categories.map(c =>
      `<div class="cat-chip" data-cat="${c}">
        <span class="cat-chip-icon">${getCategoryIcon(c)}</span>
        <span class="cat-chip-name">${c}</span>
      </div>`
    ).join("");

  scroll.querySelectorAll(".cat-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      navigate("search");
      setTimeout(() => {
        const catFilter = $("#categoryFilter");
        if (catFilter) {
          catFilter.value = chip.dataset.cat;
          loadSearchPage();
        }
      }, 50);
    });
  });
}

/* ── Health Services ── */
async function loadHealthServices() {
  try {
    state.healthServices = await api("/public/health-services");
    if (!Array.isArray(state.healthServices)) state.healthServices = [];
    renderHealthServices();
  } catch (err) {
    console.error("loadHealthServices:", err);
  }
}

function renderHealthServices() {
  const grid = $("#healthServicesGrid");
  if (!grid) return;
  // Only show first 3 for the Bento preview
  grid.innerHTML = state.healthServices.slice(0, 3).map(s => `
    <div class="hs-mini-item">
      <div class="hs-mini-icon">${s.icon}</div>
      <div class="hs-mini-info">
        <h4>${s.title}</h4>
        <p>${s.price} • ${s.availableAt}</p>
      </div>
    </div>
  `).join("");
}

/* ── Featured Medicines ── */
async function loadFeaturedMedicines() {
  try {
    const meds = await api("/public/medicines");
    state.medicines = Array.isArray(meds) ? meds : [];
    renderFeaturedMedicines(state.medicines.slice(0, 10));
  } catch (err) {
    console.error("loadFeaturedMedicines:", err);
  }
}

function renderFeaturedMedicines(meds) {
  const scroll = $("#featuredMedicines");
  if (!scroll) return;
  scroll.innerHTML = meds.map(m => medicineCardHTML(m)).join("");
  attachCardHandlers(scroll);
}

/* ── Stores ── */
async function loadStores() {
  try {
    state.stores = await api("/public/stores");
    if (!Array.isArray(state.stores)) state.stores = [];
    renderStores();
  } catch (err) {
    console.error("loadStores:", err);
  }
}

function renderStores() {
  const grid = $("#storesGrid");
  if (!grid) return;
  grid.innerHTML = state.stores.map(s => {
    const isSubaSri = s.name.includes("Suba Sri");
    return `
    <div class="store-card">
      <div class="store-icon">🏪</div>
      <div class="store-info">
        <h3>${s.name}${isSubaSri ? ' <span class="coming-soon-badge" style="font-size:0.7em; background:#ffeb3b; color:#333; padding:2px 6px; border-radius:4px; vertical-align:middle; margin-left: 6px;">Coming Soon</span>' : ''}</h3>
        <p>${s.address}</p>
        <p>📞 ${s.phone} &nbsp;|&nbsp; 🕐 ${s.timings}</p>
        ${isSubaSri ? 
          `<p style="color:#d32f2f; font-weight:600; font-size:0.85rem; margin-top:8px;">App ordering coming soon. Call <strong>9677040040</strong> for delivery.</p>` : 
          `<a class="store-link" href="${s.mapUrl}" target="_blank" rel="noopener">
            📍 Get Directions →
          </a>`
        }
      </div>
    </div>
  `}).join("");
}

/* ══════════════════════════════
   MEDICINE CARD HTML — APOLLO STYLE
   With quantity stepper (− count +)
   ══════════════════════════════ */
function medicineCardHTML(m) {
  const disc = discountPct(m.price, m.discountPrice);
  const inCart = state.cart.find(c => c.id === m.id);
  const isDisabled = m.stockQuantity <= 0;

  let actionHTML;
  if (isDisabled) {
    actionHTML = `<div class="med-stock out-of-stock" style="font-size:0.75rem;">Out of Stock</div>`;
  } else if (inCart) {
    actionHTML = `
      <div class="qty-stepper" data-id="${m.id}" style="margin:0;">
        <button class="qty-step-btn minus" data-action="minus" data-id="${m.id}">−</button>
        <span class="qty-step-value">${inCart.qty}</span>
        <button class="qty-step-btn plus" data-action="plus" data-id="${m.id}">+</button>
      </div>`;
  } else {
    actionHTML = `<button class="add-btn-mini" data-id="${m.id}">+</button>`;
  }

  return `
    <div class="med-card-premium" data-id="${m.id}">
      <div class="med-image-container">
        ${m.imageUrl ? 
          `<img src="${medImgUrl(m.imageUrl)}" loading="lazy" alt="${m.name}" class="med-image-file" onerror="this.parentElement.innerHTML='💊'; this.parentElement.classList.add('no-image');">` : 
          '💊'
        }
        ${disc > 0 ? `<div class="med-badge">${disc}% OFF</div>` : ""}
        ${m.requiresPrescription ? '<div class="med-badge" style="top:auto; bottom:8px; background:var(--accent); color:white;">℞ Rx</div>' : ""}
      </div>
      <div class="med-name">${m.name}</div>
      <div class="med-composition">${m.composition || m.manufacturer}</div>
      <div class="med-footer">
        <div class="med-price">${formatPrice(m.discountPrice)}</div>
        ${actionHTML}
      </div>
    </div>
  `;
}

function attachCardHandlers(container) {
  // Add to Cart buttons (matches .add-btn-mini generated in medicineCardHTML)
  container.querySelectorAll(".add-btn-mini").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      addToCart(btn.dataset.id);
      refreshMedicineCards(container);
    });
  });

  // Stepper buttons
  container.querySelectorAll(".qty-step-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const delta = btn.dataset.action === "plus" ? 1 : -1;
      updateCartQtyInline(id, delta);
      refreshMedicineCards(container);
    });
  });
}

function refreshMedicineCards(container) {
  // Re-render the cards in this container to reflect cart changes
  const cards = container.querySelectorAll(".med-card-premium");
  cards.forEach(card => {
    const id = card.dataset.id;
    const med = state.medicines.find(m => m.id === id);
    if (!med) return;
    // Replace just the card content
    const newCard = document.createElement("div");
    newCard.innerHTML = medicineCardHTML(med);
    const replacement = newCard.firstElementChild;
    card.replaceWith(replacement);
  });
  // Re-attach handlers
  attachCardHandlers(container);
}

/* ══════════════════════════════
   SEARCH PAGE
   ══════════════════════════════ */
async function loadSearchPage() {
  const q = $("#globalSearch")?.value || "";
  const cat = $("#categoryFilter")?.value || "";
  const branch = $("#branchFilter")?.value || "";
  const sort = $("#sortFilter")?.value || "name";

  let params = new URLSearchParams();
  if (q) params.set("q", q);
  if (cat) params.set("category", cat);
  if (branch) params.set("branch", branch);

  try {
    let meds = await api(`/public/medicines?${params}`);
    if (!Array.isArray(meds)) meds = [];

    // Update global medicines for card refresh
    if (meds.length > 0) {
      meds.forEach(m => {
        if (!state.medicines.find(sm => sm.id === m.id)) state.medicines.push(m);
      });
    }

    // Sort
    if (sort === "name") meds.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "price-low") meds.sort((a, b) => a.discountPrice - b.discountPrice);
    if (sort === "price-high") meds.sort((a, b) => b.discountPrice - a.discountPrice);

    const grid = $("#searchResults");
    const empty = $("#searchEmpty");
    if (!grid) return;

    if (meds.length === 0) {
      grid.innerHTML = "";
      if (empty) empty.style.display = "block";
      return;
    }

    if (empty) empty.style.display = "none";
    grid.innerHTML = meds.map(m => medicineCardHTML(m)).join("");
    attachCardHandlers(grid);

    // Populate category filter if not done
    if ($("#categoryFilter")?.options.length <= 1) {
      const cats = await api("/public/categories");
      const categoriesList = Array.isArray(cats) ? cats : [];
      const sel = $("#categoryFilter");
      categoriesList.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c; opt.textContent = c;
        sel.appendChild(opt);
      });
    }
  } catch (err) {
    console.error("loadSearchPage:", err);
  }
}

// Search input handler
let searchDebounce;
document.addEventListener("DOMContentLoaded", () => {
  const searchInput = $("#globalSearch");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        if (state.currentPage !== "search") navigate("search");
        else loadSearchPage();
      }, 300);
    });

    searchInput.addEventListener("focus", () => {
      if (state.currentPage !== "search") navigate("search");
    });
  }

  // Filter change handlers
  ["#categoryFilter", "#branchFilter", "#sortFilter"].forEach(sel => {
    const el = $(sel);
    if (el) el.addEventListener("change", loadSearchPage);
  });

  // Delivery area change → recalculate cart totals
  const deliveryArea = $("#deliveryArea");
  if (deliveryArea) deliveryArea.addEventListener("change", renderCart);
});

/* ══════════════════════════════
   CART
   ══════════════════════════════ */
function addToCart(medicineId) {
  const med = state.medicines.find(m => m.id === medicineId);
  if (!med) return;
  const existing = state.cart.find(c => c.id === medicineId);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      id: med.id,
      name: med.name,
      price: med.discountPrice,
      originalPrice: med.price,
      manufacturer: med.manufacturer,
      requiresPrescription: med.requiresPrescription,
      qty: 1
    });
  }
  saveCart();
  toast(`${med.name} added to cart`, "success");
}

function removeFromCart(medicineId) {
  state.cart = state.cart.filter(c => c.id !== medicineId);
  saveCart();
  renderCart();
}

function updateCartQty(medicineId, delta) {
  const item = state.cart.find(c => c.id === medicineId);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  saveCart();
  renderCart();
}

function updateCartQtyInline(medicineId, delta) {
  const item = state.cart.find(c => c.id === medicineId);
  if (!item) return;
  const newQty = item.qty + delta;
  if (newQty <= 0) {
    // Remove from cart
    state.cart = state.cart.filter(c => c.id !== medicineId);
  } else {
    item.qty = newQty;
  }
  saveCart();
}

function renderCart() {
  const list = $("#cartItems");
  const empty = $("#cartEmpty");
  const summary = $("#cartSummary");

  if (state.cart.length === 0) {
    if (list) list.innerHTML = "";
    if (empty) empty.style.display = "block";
    if (summary) summary.style.display = "none";
    return;
  }

  if (empty) empty.style.display = "none";
  if (summary) summary.style.display = "block";

  // Check if any item requires prescription
  const hasRxItems = state.cart.some(i => i.requiresPrescription);

  if (list) {
    list.innerHTML = state.cart.map(item => `
      <div class="cart-item" data-id="${item.id}">
        <div class="cart-item-icon">💊</div>
        <div class="cart-item-info">
          <h4>${item.name}${item.requiresPrescription ? ' <span class="rx-tag">℞</span>' : ''}</h4>
          <p>${item.manufacturer}</p>
          <span class="cart-item-price">${formatPrice(item.price * item.qty)}</span>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" data-action="minus" data-id="${item.id}">−</button>
          <span class="qty-value">${item.qty}</span>
          <button class="qty-btn" data-action="plus" data-id="${item.id}">+</button>
        </div>
        <button class="cart-remove" data-remove="${item.id}">✕</button>
      </div>
    `).join("");

    // Qty handlers
    list.querySelectorAll(".qty-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const delta = btn.dataset.action === "plus" ? 1 : -1;
        updateCartQty(btn.dataset.id, delta);
      });
    });

    // Remove handlers
    list.querySelectorAll(".cart-remove").forEach(btn => {
      btn.addEventListener("click", () => removeFromCart(btn.dataset.remove));
    });
  }

  // Update totals
  const subtotal = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const deliveryArea = $("#deliveryArea")?.value || "Thirupapuliyur";
  const isOutsideCity = deliveryArea === "Other";
  const deliveryFee = isOutsideCity ? 40 : 0;
  const total = subtotal + deliveryFee;

  const subEl = $("#cartSubtotal");
  const totEl = $("#cartTotal");
  if (subEl) subEl.textContent = formatPrice(subtotal);
  if (totEl) totEl.textContent = formatPrice(total);

  const deliveryBadge = $("#cartDeliveryBadge");
  if (deliveryBadge) {
    if (isOutsideCity) {
      deliveryBadge.style.cssText = "background: #fff3e0; color: #e65100; font-weight: 700; padding: 4px 8px; border-radius: 4px; border: 1px solid #ffe0b2;";
      deliveryBadge.className = "";
      deliveryBadge.textContent = "₹40";
    } else {
      deliveryBadge.style.cssText = "background: #e8f5e9; color: #2e7d32; font-weight: 700; padding: 4px 8px; border-radius: 4px; border: 1px solid #c8e6c9;";
      deliveryBadge.className = "";
      deliveryBadge.textContent = "FREE";
    }
  }

  // Show/hide prescription upload section in cart
  const rxNotice = $("#cartRxNotice");
  if (rxNotice) {
    rxNotice.style.display = hasRxItems ? "block" : "none";
  }

  // Pre-fill address
  const addrEl = $("#deliveryAddress");
  if (addrEl && !addrEl.value && state.user?.address) {
    addrEl.value = state.user.address;
  }
}

/* ── Place Order ── */
document.addEventListener("DOMContentLoaded", () => {
  const placeBtn = $("#placeOrderBtn");
  if (placeBtn) {
    placeBtn.addEventListener("click", async () => {
      if (!state.token) {
        toast("Please login first", "error");
        navigate("account");
        return;
      }
      if (state.cart.length === 0) {
        toast("Cart is empty", "error");
        return;
      }

      const address = $("#deliveryAddress")?.value || "";
      const deliveryArea = $("#deliveryArea")?.value || "Other";
      const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked')?.value || "COD";

      if (!address.trim()) {
        toast("Please enter delivery address", "error");
        return;
      }

      // Check for prescription items with outside delivery
      const hasRx = state.cart.some(i => i.requiresPrescription);
      if (deliveryArea === "Other" && hasRx) {
        toast("Prescription medicines can only be delivered within Cuddalore", "error");
        return;
      }

      // Check if user has prescription if cart has rx items
      if (hasRx) {
        try {
          const prescriptions = await api("/prescriptions");
          const hasValid = prescriptions.some(p => p.status === "approved" || p.status === "pending");
          if (!hasValid) {
            showMissingPrescriptionModal();
            return;
          }
        } catch (e) {
          console.error("Prescription check error:", e);
        }
      }

      try {
        placeBtn.disabled = true;
        placeBtn.textContent = "Placing Order...";

        const res = await api("/customer/orders", {
          method: "POST",
          body: {
            items: state.cart.map(i => ({ medicineId: i.id, quantity: i.qty })),
            paymentMethod,
            deliveryAddress: address,
            deliveryArea
          }
        });

        if (res.id) {
          state.cart = [];
          saveCart();
          toast("Order placed successfully! 🎉", "success");
          navigate("orders");
        } else {
          if (res.message && (res.message.toLowerCase().includes("prescription") || res.message.toLowerCase().includes("rx"))) {
            showMissingPrescriptionModal();
          } else {
            toast(res.message || "Failed to place order", "error");
          }
        }
      } catch (err) {
        if (err.message && (err.message.toLowerCase().includes("prescription") || err.message.toLowerCase().includes("rx"))) {
          showMissingPrescriptionModal();
        } else {
          toast(err.message || "Error placing order", "error");
        }
      } finally {
        placeBtn.disabled = false;
        placeBtn.textContent = "Place Order";
      }
    });
  }
});

/* ══════════════════════════════
   PRESCRIPTION UPLOAD
   ══════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  const fileInput = $("#rxFileInput");
  const preview = $("#rxFilePreview");
  
  // Camera Elements
  const rxCameraBtn = $("#rxCameraBtn");
  const rxCameraContainer = $("#rxCameraContainer");
  const rxVideo = $("#rxVideo");
  const rxCanvas = $("#rxCanvas");
  const rxCapturedImage = $("#rxCapturedImage");
  const rxControlsLive = $("#rxCameraControlsLive");
  const rxControlsReview = $("#rxCameraControlsReview");
  
  let rxCameraStream = null;
  let rxCapturedPhotoBlob = null;

  const handleFile = (input) => {
    if (input.files && input.files.length > 0) {
      if (rxCapturedPhotoBlob) cancelCamera(); // clear camera if they picked a file
      if (preview) {
        preview.style.display = "block";
        preview.textContent = `📄 ${input.files[0].name || "prescription.jpg"}`;
      }
    }
  };

  if (fileInput) fileInput.addEventListener("change", () => handleFile(fileInput));

  // --- Camera Logic ---
  const startCamera = async () => {
    try {
      rxCameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (rxVideo) {
        rxVideo.srcObject = rxCameraStream;
        rxVideo.style.display = "block";
      }
      rxCapturedImage.style.display = "none";
      rxControlsLive.style.display = "flex";
      rxControlsReview.style.display = "none";
      if (fileInput) fileInput.value = ""; // clear file input if they start camera
      if (preview) preview.style.display = "none";
    } catch (err) {
      toast("Could not access camera. Please check permissions.", "error");
      console.error(err);
      cancelCamera();
    }
  };

  const stopCamera = () => {
    if (rxCameraStream) {
      rxCameraStream.getTracks().forEach(track => track.stop());
      rxCameraStream = null;
    }
    if (rxVideo) rxVideo.srcObject = null;
  };

  const cancelCamera = () => {
    stopCamera();
    rxCapturedPhotoBlob = null;
    if (rxCameraContainer) rxCameraContainer.style.display = "none";
  };

  const capturePhoto = () => {
    if (!rxVideo || !rxCanvas) return;
    const ctx = rxCanvas.getContext("2d");
    rxCanvas.width = rxVideo.videoWidth;
    rxCanvas.height = rxVideo.videoHeight;
    // Mirror the canvas draw if video is mirrored
    ctx.translate(rxCanvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(rxVideo, 0, 0, rxCanvas.width, rxCanvas.height);
    
    rxCanvas.toBlob((blob) => {
      rxCapturedPhotoBlob = blob;
      rxCapturedImage.src = URL.createObjectURL(blob);
      rxVideo.style.display = "none";
      rxCapturedImage.style.display = "block";
      rxControlsLive.style.display = "none";
      rxControlsReview.style.display = "flex";
      stopCamera();
    }, 'image/jpeg', 0.85);
  };

  if (rxCameraBtn) {
    rxCameraBtn.addEventListener("click", () => {
      if (rxCameraContainer) rxCameraContainer.style.display = "flex";
      startCamera();
    });
  }

  const btnCapture = $("#rxBtnCapture");
  const btnCancelCam = $("#rxBtnCancelCamera");
  const btnRecapture = $("#rxBtnRecapture");
  const btnRemovePhoto = $("#rxBtnRemovePhoto");

  if (btnCapture) btnCapture.addEventListener("click", capturePhoto);
  if (btnCancelCam) btnCancelCam.addEventListener("click", cancelCamera);
  if (btnRecapture) btnRecapture.addEventListener("click", () => {
    rxCapturedPhotoBlob = null;
    startCamera();
  });
  if (btnRemovePhoto) btnRemovePhoto.addEventListener("click", cancelCamera);
  // --------------------

  const placeOrderCheck = $("#rxPlaceOrderCheck");
  const deliveryFields = $("#rxDeliveryFields");
  if (placeOrderCheck && deliveryFields) {
    placeOrderCheck.addEventListener("change", () => {
      deliveryFields.style.display = placeOrderCheck.checked ? "block" : "none";
      if (placeOrderCheck.checked && state.user?.address) {
        const addr = $("#rxDeliveryAddress");
        if (addr && !addr.value) addr.value = state.user.address;
      }
    });
  }

  const rxForm = $("#rxForm");
  if (rxForm) {
    rxForm.addEventListener("submit", async e => {
      e.preventDefault();
      if (!state.token) {
        toast("Please login first", "error");
        navigate("account");
        return;
      }

      if (!fileInput.value && !rxCapturedPhotoBlob) {
        toast("Please upload a file or take a photo first.", "warning");
        return;
      }

      const formData = new FormData(rxForm);
      if (rxCapturedPhotoBlob) {
        formData.append("cameraFile", rxCapturedPhotoBlob, "prescription_photo.jpg");
      }

      const btn = $("#rxSubmitBtn") || document.querySelector('#rxForm button[type="submit"]');
      if (!btn) return;
      
      try {
        btn.textContent = "Uploading...";

        const res = await fetch(`${API}/customer/prescriptions`, {
          method: "POST",
          headers: { Authorization: `Bearer ${state.token}` },
          body: formData
        }).then(r => r.json());

        const data = res.data || res;
        if (data.id) {
          const placeOrderCheck = $("#rxPlaceOrderCheck");
          const hasCartItems = state.cart.length > 0;
          if (hasCartItems || (placeOrderCheck && placeOrderCheck.checked)) {
             const addr = $("#rxDeliveryAddress")?.value || "";
             const area = $("#rxDeliveryArea")?.value || "Other";
             if (!addr) {
                toast("Prescription uploaded, but address missing for order.", "warning");
                return;
             }
             const orderItems = hasCartItems 
               ? state.cart.map(i => ({ medicineId: i.id, quantity: i.qty })) 
               : [];
             const orderRes = await api("/customer/orders", {
               method: "POST",
               body: {
                 items: orderItems,
                 prescriptionId: data.id,
                 paymentMethod: "COD",
                 deliveryAddress: addr,
                 deliveryArea: area
               }
             });
             if (orderRes.id) {
               if (hasCartItems) {
                 state.cart = [];
                 saveCart();
               }
               toast("Prescription uploaded and Order Placed! 🎉", "success");
               rxForm.reset();
               if (preview) preview.style.display = "none";
               const deliveryFields = $("#rxDeliveryFields");
               if (deliveryFields) deliveryFields.style.display = "none";
               navigate("orders");
             } else {
               toast("Prescription uploaded, but ordering failed.", "error");
             }
          } else {
            toast("Prescription uploaded! We'll review it shortly. ✅", "success");
            rxForm.reset();
            if (preview) preview.style.display = "none";
          }
        } else {
          toast(res.message || "Upload failed", "error");
        }
      } catch (err) {
        toast("Error uploading prescription", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Submit Prescription";
      }
    });
  }
});

/* ══════════════════════════════
   ORDERS
   ══════════════════════════════ */
async function loadOrders() {
  if (!state.token) {
    const empty = $("#ordersEmpty");
    if (empty) {
      empty.style.display = "block";
      const p = empty.querySelector("p");
      if (p) p.textContent = "Please login to view orders";
    }
    return;
  }

  try {
    const orders = await api("/customer/orders");
    const ordersList = Array.isArray(orders) ? orders : [];
    const list = $("#ordersList");
    const empty = $("#ordersEmpty");

    if (!ordersList.length) {
      if (list) list.innerHTML = "";
      if (empty) empty.style.display = "block";
      return;
    }

    if (empty) empty.style.display = "none";

    const statusLabels = {
      confirmed: "Confirmed",
      preparing: "Preparing",
      out_for_delivery: "Out for Delivery",
      delivered: "Delivered",
      pending: "Pending",
      pending_verification: "Pending Verification",
      rejected: "Rejected"
    };

    if (list) {
      list.innerHTML = ordersList.reverse().map(o => {
        const items = o.orderItems || o.items || [];
        const isRejected = o.orderStatus === "rejected";
        return `
        <div class="order-card" style="${isRejected ? 'border-color:var(--danger); background:#fef2f2;' : ''}">
          <div class="order-header">
            <span class="order-id">#${o.id.slice(-6).toUpperCase()}${o.prescriptionId || o.prescription_id ? ' <span class="rx-tag">℞ Rx Attached</span>' : ''}</span>
            <span class="order-status ${o.orderStatus}">${statusLabels[o.orderStatus] || o.orderStatus}</span>
          </div>
          ${isRejected ? `<div style="color:var(--danger); font-weight:800; font-size:0.9rem; margin-bottom:8px;">Order Rejected Scrutiny Found!!!</div>` : ''}
          <div class="order-items">
            ${items.length ? items.map(i => `${i.medicineName || i.name || "Item"} × ${i.quantity || 1}`).join("<br>") : (o.prescriptionId ? "<em>Rx attached</em>" : "<em>No items</em>")}
          </div>
          <div class="order-footer" style="display:flex; justify-content:space-between; align-items:flex-end;">
            <div style="display:flex; flex-direction:column; gap:8px;">
              <span class="order-total">${o.totalPrice ? formatPrice(o.totalPrice) : "Pending"}</span>
              <button class="btn btn-sm btn-outline" style="border-color:var(--primary); color:var(--primary); padding:4px 8px; font-size:0.75rem;" onclick="downloadInvoice('${o.id}')">⬇️ Download Invoice</button>
            </div>
            <div style="text-align:right;">
              <span class="order-payment">${o.paymentMethod === "COD" ? "💵 COD" : "📱 UPI"}</span>
              &nbsp;•&nbsp;
              <span class="order-date">${new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
            </div>
          </div>
        </div>
      `}).join("");
    }
  } catch (err) {
    console.error("loadOrders:", err);
  }
}

window.downloadInvoice = async function(orderId) {
  try {
    const orders = await api("/customer/orders");
    const order = orders.find(o => o.id === orderId);
    if (!order) {
      toast("Order not found", "error");
      return;
    }

    const items = order.orderItems || order.items || [];
    let itemsRows = "";
    let subtotal = 0;

    if (items.length === 0) {
      itemsRows = `<tr><td colspan="5">Prescription attached - Items pending verification</td></tr>`;
    } else {
      items.forEach((item, index) => {
        const qty = item.quantity || 1;
        const price = item.unitPrice || 0;
        const total = qty * price;
        subtotal += total;
        itemsRows += `
          <tr>
            <td>${index + 1}</td>
            <td style="text-align: left;">${item.medicineName || item.name || "Item"}</td>
            <td>${qty}</td>
            <td>${price}</td>
            <td>${total}</td>
          </tr>
        `;
      });
    }

    // Example calc where the grand total is order.totalPrice
    // Since GST is included in MRP usually, we can show it as a backwards calculation or just 0 if not needed, but user requested GST 5% in their template. Let's make subtotal = total - gst - delivery
    let grandTotal = order.totalPrice || 0;
    
    // In the user's template example, subtotal + gst + delivery = grandTotal
    // For simplicity, let's treat the api total as grandTotal.
    // If deliveryArea is not "Other", delivery is 0. Else 40.
    const deliveryFee = (order.deliveryArea && order.deliveryArea === "Other") ? 40 : 0;
    
    // Let's assume order.totalPrice already includes the delivery fee and GST is part of subtotal or calculated approx
    // To match the user template format closely without breaking math:
    const baseTotal = grandTotal - deliveryFee;
    let gstAmount = Math.round(baseTotal * 0.05); // Rough 5% GST assumed included
    let actualSubtotal = baseTotal - gstAmount;
    if (items.length === 0) {
       actualSubtotal = 0;
       gstAmount = 0;
    }

    const invoiceHtml = `<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      margin: 40px;
      color: #334155;
      background: #f8fafc;
    }
    .invoice-container {
      background: #ffffff;
      padding: 40px;
      border-radius: 16px;
      box-shadow: 0 12px 24px -8px rgba(0,0,0,0.08);
      max-width: 800px;
      margin: 0 auto;
    }
    .header {
      text-align: center;
      padding-bottom: 20px;
      border-bottom: 2px solid #e2e8f0;
      margin-bottom: 30px;
    }
    .title {
      font-size: 32px;
      font-weight: 900;
      color: #0d9488;
      margin-bottom: 8px;
      letter-spacing: -0.02em;
    }
    .sub {
      font-size: 14px;
      color: #64748b;
      margin-bottom: 4px;
    }
    .section {
      margin-top: 24px;
    }
    .section-title {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
    }
    th {
      background: #f1f5f9;
      color: #475569;
      font-weight: 600;
      text-transform: uppercase;
      font-size: 12px;
      letter-spacing: 0.05em;
      padding: 12px;
      border: 1px solid #e2e8f0;
    }
    td {
      padding: 12px;
      text-align: center;
      border: 1px solid #e2e8f0;
      color: #334155;
      font-size: 14px;
    }
    .tbl-details td {
      text-align: left;
    }
    .right {
      text-align: right;
    }
    .bold {
      font-weight: 700;
      color: #0f172a;
    }
    .tot-row td {
      border: none;
      padding: 8px 12px;
      text-align: right;
    }
    .tot-row .right {
      text-align: right;
    }
    .tot-row-last td {
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 16px;
    }
    .grand-tot td {
      font-size: 16px;
      padding-top: 16px;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 13px;
      color: #64748b;
    }
  </style>
</head>
<body>
<div class="invoice-container">
  <!-- HEADER -->
  <div class="header">
    <div class="title">Jai Sri Raghavendra Medicals</div>
    <div class="sub">85A, Sankaran Street, Thirupapuliyur, Cuddalore - 2</div>
    <div class="sub">GSTIN: __________ (Update Later)</div>
    <div class="sub">Drug License No: __________</div>
    <div class="sub">Pharmacist License No: __________</div>
    <div class="sub">Phone: __________</div>
  </div>

  <!-- INVOICE DETAILS -->
  <div class="section">
    <table class="tbl-details">
      <tr>
        <td><span class="bold">Invoice No:</span> INV-${order.id.slice(-6).toUpperCase()}</td>
        <td><span class="bold">Date:</span> ${new Date(order.createdAt).toLocaleDateString("en-IN")}</td>
      </tr>
      <tr>
        <td><span class="bold">Order ID:</span> #${order.id.slice(-6).toUpperCase()}</td>
        <td><span class="bold">Payment Mode:</span> ${order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'UPI / Card'}</td>
      </tr>
    </table>
  </div>

  <!-- CUSTOMER DETAILS -->
  <div class="section" style="padding: 16px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; text-align: left;">
    <div class="section-title" style="margin-bottom: 8px; font-size: 14px;">Bill To:</div>
    <div style="font-size: 16px; color: #0f172a; margin-bottom: 4px; font-weight: 600;">${state.user?.name || 'Customer'}</div>
    <div style="font-size: 14px; color: #475569; margin-bottom: 4px;">Phone: ${state.user?.phone || ''}</div>
    <div style="font-size: 14px; color: #475569;">Address: ${order.deliveryAddress || state.user?.address || 'N/A'}</div>
  </div>

  <!-- MEDICINE TABLE -->
  <div class="section">
    <table>
      <tr>
        <th>#</th>
        <th>Medicine Name</th>
        <th>Qty</th>
        <th>Price (₹)</th>
        <th>Total (₹)</th>
      </tr>
      ${itemsRows}
    </table>
  </div>

  <!-- TOTAL SECTION -->
  <div class="section">
    <table style="width: 50%; margin-left: auto; border: none; margin-top: 20px;">
      <tr class="tot-row">
        <td class="right" style="border: none;"><span class="bold">Subtotal (Exc. GST):</span></td>
        <td style="border: none;">₹${actualSubtotal}</td>
      </tr>
      <tr class="tot-row">
        <td class="right" style="border: none;"><span class="bold">GST (Est. 5%):</span></td>
        <td style="border: none;">₹${gstAmount}</td>
      </tr>
      <tr class="tot-row tot-row-last">
        <td class="right" style="border: none;"><span class="bold">Delivery Charges:</span></td>
        <td style="border: none;">₹${deliveryFee}</td>
      </tr>
      <tr class="tot-row grand-tot">
        <td class="right" style="border: none;"><span class="bold" style="color: #0d9488; font-size: 18px;">Grand Total:</span></td>
        <td style="border: none;"><span class="bold" style="color: #0d9488; font-size: 18px;">₹${grandTotal}</span></td>
      </tr>
    </table>
  </div>

  <!-- FOOTER -->
  <div class="footer">
    <p style="margin-bottom: 20px;"><span class="bold">Notes:</span> Medicines once sold cannot be returned.</p>
    <div style="margin-top: 40px; margin-left: auto; width: 200px; text-align: center; border-top: 1px solid #334155; padding-top: 8px;">
      <span class="bold">Authorized Signature</span>
    </div>
  </div>
</div>
</body>
</html>`;

    // Download the HTML file
    const blob = new Blob([invoiceHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Invoice_${order.id.slice(-6)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Invoice Downloaded!", "success");

  } catch (err) {
    console.error("Download invoice error:", err);
    toast("Failed to generate invoice", "error");
  }
}

/* ══════════════════════════════
   AUTH / ACCOUNT
   ══════════════════════════════ */
function renderAccount() {
  const loggedOut = $("#accountLoggedOut");
  const loggedIn = $("#accountLoggedIn");
  if (state.token && state.user) {
    if (loggedOut) loggedOut.style.display = "none";
    if (loggedIn) loggedIn.style.display = "block";
    const avatar = $("#profileAvatar");
    const name = $("#profileName");
    const phone = $("#profilePhone");
    if (avatar) avatar.textContent = (state.user.name || "G").charAt(0).toUpperCase();
    if (name) name.textContent = state.user.name || "Guest Customer";
    if (phone) phone.textContent = `+91 ${state.user.phone}`;
  } else {
    if (loggedOut) loggedOut.style.display = "block";
    if (loggedIn) loggedIn.style.display = "none";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // OTP button
  const otpBtn = $("#sendOtpBtn");
  if (otpBtn) {
    otpBtn.addEventListener("click", async () => {
      const phone = document.querySelector('#loginForm input[name="phone"]')?.value;
      if (!phone) { toast("Enter phone number", "error"); return; }
      otpBtn.textContent = "Sending...";
      try {
        await api("/auth/customer/request-otp", { method: "POST", body: { phone } });
        otpBtn.textContent = "OTP Sent ✓";
        toast("OTP sent: 123456 (demo)", "success");
      } catch (err) {
        otpBtn.textContent = "Send OTP";
        toast("Error sending OTP", "error");
      }
    });
  }

  // Login form
  const loginForm = $("#loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      const data = Object.fromEntries(fd.entries());
      try {
        const res = await api("/auth/customer/verify-otp", {
          method: "POST",
          body: data
        });
        const theToken = res.token;
        const theUser = res.user || res;
        if (theToken) {
          state.token = theToken;
          state.user = theUser;
          localStorage.setItem("rm_token", theToken);
          localStorage.setItem("rm_user", JSON.stringify(theUser));
          toast(`Welcome, ${theUser.name || "Customer"}! 👋`, "success");
          renderAccount();
        } else {
          toast(res.message || "Login failed", "error");
        }
      } catch (err) {
        toast(err.message || "Login error", "error");
      }
    });
  }

  // Logout
  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      state.token = null;
      state.user = null;
      localStorage.removeItem("rm_token");
      localStorage.removeItem("rm_user");
      toast("Logged out", "");
      renderAccount();
    });
  }

  // Header cart button
  const headerCart = $("#headerCartBtn");
  if (headerCart) headerCart.addEventListener("click", () => navigate("cart"));

  // Header account button
  const headerAccount = $("#headerAccountBtn");
  if (headerAccount) headerAccount.addEventListener("click", () => navigate("account"));
});

/* ══════════════════════════════
   INIT
   ══════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
  loadHomePage();
});


/* ── Missing Prescription Warning Modal ── */
function showMissingPrescriptionModal() {
  const existing = document.getElementById("missingRxModal");
  if (existing) existing.remove();

  const modalHtml = `
    <div id="missingRxModal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 99999; animation: fadeIn 0.2s ease-out;">
      <div style="background: white; border-radius: 16px; max-width: 90%; width: 420px; padding: 32px 24px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04); text-align: center; border: 1px solid #f1f5f9; animation: scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);">
        <div style="width: 64px; height: 64px; background: #fff1f2; color: #f43f5e; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2rem; margin: 0 auto 20px;">⚠️</div>
        <h3 style="margin: 0 0 12px 0; font-size: 1.35rem; font-weight: 800; color: #0f172a; font-family: 'Inter', sans-serif;">Missing Prescription</h3>
        <p style="margin: 0 0 24px 0; font-size: 0.92rem; color: #475569; line-height: 1.6; font-family: 'Inter', sans-serif;">Your cart contains items that require a prescription, but no valid prescription was found. Please upload a prescription first.</p>
        <div style="display: flex; gap: 12px; justify-content: center;">
          <button id="rxModalClose" class="btn btn-outline" style="flex: 1; padding: 12px; border-radius: 8px; font-weight: 600; font-size: 0.9rem; cursor: pointer; transition: all 0.2s; background: white; border: 1.5px solid #cbd5e1; color: #475569;">Cancel</button>
          <button id="rxModalUpload" class="btn btn-primary" style="flex: 1; padding: 12px; border-radius: 8px; font-weight: 600; font-size: 0.9rem; background: #e11d48; border: none; color: white; cursor: pointer; transition: all 0.2s;">Upload Rx</button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);

  if (!document.getElementById("modalAnimStyles")) {
    const style = document.createElement("style");
    style.id = "modalAnimStyles";
    style.innerHTML = `
      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes scaleUp { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
      #missingRxModal button:hover { transform: translateY(-1px); }
      #missingRxModal button:active { transform: translateY(0); }
    `;
    document.head.appendChild(style);
  }

  const modal = document.getElementById("missingRxModal");
  modal.querySelector("#rxModalClose").addEventListener("click", () => {
    modal.remove();
  });
  modal.querySelector("#rxModalUpload").addEventListener("click", () => {
    modal.remove();
    navigate("prescription");
  });
}
