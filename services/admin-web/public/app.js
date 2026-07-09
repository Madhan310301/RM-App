/* ═══════════════════════════════════════════
   RAGHAVENDRA MEDICALS — ADMIN DASHBOARD JS
   Full admin SPA logic — Fixed & Premium
   ═══════════════════════════════════════════ */

const API_HOST = window.location.hostname;
const API = `http://${API_HOST}:4000/api`;
const API_ORIGIN = `http://${API_HOST}:4000`;
function medImgUrl(url) { if (!url) return ''; return url.startsWith('/uploads') ? API_ORIGIN + url : url; }
let token = localStorage.getItem("rm_admin_token") || null;
let adminInfo = JSON.parse(localStorage.getItem("rm_admin_info") || "null");

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

function apiCall(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!(opts.body instanceof FormData)) headers["Content-Type"] = "application/json";
  return fetch(`${API}${path}`, {
    ...opts,
    headers,
    body: opts.body instanceof FormData ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined
  }).then(async r => {
    if (r.status === 401) {
      token = null;
      adminInfo = null;
      localStorage.removeItem("rm_admin_token");
      localStorage.removeItem("rm_admin_info");
      showLogin();
      throw { message: "Session expired. Please login again." };
    }
    const json = await r.json().catch(() => null);
    if (!r.ok) {
      let msg = json?.message || "An error occurred";
      if (r.status === 403) msg = "Access Denied: Admin privileges required.";
      if (r.status >= 500) msg = "Server Error: Please try again later.";
      throw { message: msg, ...json };
    }
    if (json && json.success !== undefined) {
      if (!json.success) throw { message: json.message || "Request failed", ...json };
      return json.data;
    }
    return json;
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

// ═══ Global Image Preview Helper ═══
window.updateImagePreview = function(input, imgId) {
  const img = document.getElementById(imgId);
  const placeholder = img.nextElementSibling;
  
  if (input.value && input.value.trim() !== '') {
    img.src = input.value;
    img.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  } else {
    img.src = '';
    img.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
  }
};

window.handleImageUpload = async function(fileInput, imgId) {
  if (!fileInput.files || fileInput.files.length === 0) return;
  const file = fileInput.files[0];
  const formData = new FormData();
  formData.append("image", file);
  
  const textInput = fileInput.closest('.form-group').querySelector('input[name="imageUrl"]');
  const ogPlaceholder = textInput.placeholder;
  
  try {
    textInput.placeholder = "Uploading...";
    textInput.disabled = true;
    const res = await apiCall("/admin/upload-image", { method: "POST", body: formData });
    if (res && res.url) {
      textInput.value = res.url;
      updateImagePreview(textInput, imgId);
      toast("Image uploaded successfully!", "success");
    }
  } catch (err) {
    console.error("Image upload error:", err);
    toast("Failed to upload image", "error");
  } finally {
    textInput.placeholder = ogPlaceholder;
    textInput.disabled = false;
    fileInput.value = "";
  }
};

/* ═══ AUTH ═══ */
function checkAuth() {
  if (token && adminInfo) {
    showApp();
  } else {
    showLogin();
  }
}

function showLogin() {
  const overlay = $("#loginOverlay");
  const shell = $("#appShell");
  if (overlay) overlay.style.display = "flex";
  if (shell) shell.style.display = "none";
}

function showApp() {
  const overlay = $("#loginOverlay");
  const shell = $("#appShell");
  if (overlay) overlay.style.display = "none";
  if (shell) shell.style.display = "flex";
  const name = $("#adminName");
  if (name && adminInfo) name.textContent = adminInfo.name || "Admin";
  loadDashboard();
}

document.addEventListener("DOMContentLoaded", () => {
  checkAuth();

  // Login form
  const loginForm = $("#loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      try {
        const res = await apiCall("/auth/admin/login", {
          method: "POST",
          body: Object.fromEntries(fd.entries())
        });
        // API returns { token, user, admin } — use whichever is present
        if (res.token) {
          token = res.token;
          adminInfo = res.admin || res.user || { name: "Admin" };
          localStorage.setItem("rm_admin_token", token);
          localStorage.setItem("rm_admin_info", JSON.stringify(adminInfo));
          toast("Welcome, " + (adminInfo.name || "Admin") + "!", "success");
          showApp();
        } else {
          toast(res.message || "Login failed", "error");
        }
      } catch (err) {
        toast(err.message || "Login failed", "error");
      }
    });
  }

  // Logout
  const logoutBtn = $("#logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      token = null;
      adminInfo = null;
      localStorage.removeItem("rm_admin_token");
      localStorage.removeItem("rm_admin_info");
      showLogin();
    });
  }

  // Sidebar nav
  $$(".sidebar-item[data-page]").forEach(item => {
    item.addEventListener("click", () => navigateTo(item.dataset.page));
  });

  // Hamburger
  const sidebarBackdrop = $("#sidebarBackdrop");
  if (hamburger) {
    hamburger.addEventListener("click", () => {
      $("#sidebar").classList.toggle("open");
      sidebarBackdrop?.classList.toggle("show");
    });
  }
  const sidebarClose = $("#sidebarClose");
  if (sidebarClose) {
    sidebarClose.addEventListener("click", () => {
      $("#sidebar").classList.remove("open");
      sidebarBackdrop?.classList.remove("show");
    });
  }
  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener("click", () => {
      $("#sidebar").classList.remove("open");
      sidebarBackdrop.classList.remove("show");
    });
  }

  // Setup modules
  setupInventory();
  setupStockEntry();
  setupOrders();
  setupPrescriptions();
  setupBanners();
  setupDoctor();
  setupHealthServices();
  setupMedicineHistory();
  setupCustomerList();
});

/* ═══ NAVIGATION ═══ */
function navigateTo(page) {
  $$(".admin-page").forEach(p => p.classList.remove("active"));
  const pageEl = $(`#page-${page}`);
  if (pageEl) pageEl.classList.add("active");

  $$(".sidebar-item[data-page]").forEach(s => {
    s.classList.toggle("active", s.dataset.page === page);
  });

  const titles = {
    dashboard: "Dashboard",
    inventory: "Inventory Management",
    "stock-entry": "Stock Entry",
    orders: "Orders",
    prescriptions: "Prescriptions",
    banners: "Banner Management",
    doctor: "Doctor Status",
    "health-services": "Health Services",
    "medicine-history": "Medicine History",
    "customer-list": "Customer List"
  };
  const pt = $("#pageTitle");
  if (pt) pt.textContent = titles[page] || "Dashboard";

  // Close sidebar on mobile
  $("#sidebar")?.classList.remove("open");
  $("#sidebarBackdrop")?.classList.remove("show");

  // Load page data
  if (page === "dashboard") loadDashboard();
  if (page === "inventory") loadInventory();
  if (page === "orders") loadOrdersList();
  if (page === "prescriptions") loadPrescriptions();
  if (page === "banners") loadBanners();
  if (page === "doctor") loadDoctorStatus();
  if (page === "health-services") loadHealthServices();
  if (page === "medicine-history") loadMedicineHistory();
  if (page === "customer-list") loadCustomersList();
}

/* ═══ DASHBOARD ═══ */
async function loadDashboard() {
  try {
    const [meds, orders, rxs] = await Promise.all([
      apiCall("/admin/medicines").catch(e => { console.error("[Dashboard] Failed to fetch medicines:", e); return []; }),
      apiCall("/admin/orders").catch(e => { console.error("[Dashboard] Failed to fetch orders:", e); return []; }),
      apiCall("/admin/prescriptions").catch(e => { console.error("[Dashboard] Failed to fetch prescriptions:", e); return []; })
    ]);

    const medsList = Array.isArray(meds) ? meds : [];
    const ordersList = Array.isArray(orders) ? orders : [];
    const rxsList = Array.isArray(rxs) ? rxs : [];

    const statMeds = $("#statMedicines");
    const statOrders = $("#statOrders");
    const statRx = $("#statPrescriptions");
    const statPending = $("#statPendingOrders");

    if (statMeds) statMeds.textContent = medsList.length;
    if (statOrders) statOrders.textContent = ordersList.length;
    if (statRx) statRx.textContent = rxsList.filter(r => r.status === "pending").length;
    if (statPending) statPending.textContent = ordersList.filter(o => o.orderStatus !== "delivered" && o.orderStatus !== "rejected").length;

    // Revenue removed per request
    // Recent orders table
    const recent = ordersList.slice(-5).reverse();
    const wrap = $("#dashRecentOrders");
    if (wrap) {
      if (recent.length === 0) {
        wrap.innerHTML = '<p style="color:#9ca3af;font-size:0.85rem;">No orders yet</p>';
      } else {
        wrap.innerHTML = `<table>
          <thead><tr><th>Order ID</th><th>Items</th><th>Total</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
          ${recent.map(o => `<tr>
            <td>#${o.id.slice(-6).toUpperCase()}</td>
            <td>${getOrderItemNames(o)}</td>
            <td>₹${o.totalPrice}</td>
            <td>${statusBadge(o.orderStatus)}</td>
            <td>${new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
          </tr>`).join("")}
          </tbody></table>`;
      }
    }

    // Low-Stock Alerts
    const lowStockWrap = $("#dashLowStock");
    if (lowStockWrap) {
      const lowStockItems = medsList.filter(m => m.stockQuantity <= 10);
      if (lowStockItems.length === 0) {
        lowStockWrap.innerHTML = '<p style="color:#22c55e;font-size:0.85rem;font-weight:600;">✅ All stock levels healthy</p>';
      } else {
        lowStockWrap.innerHTML = `<table>
          <thead><tr><th>Medicine</th><th>Branch</th><th>Stock</th><th>Status</th></tr></thead>
          <tbody>
          ${lowStockItems.map(m => `<tr>
            <td><strong>${m.name}</strong></td>
            <td>${m.branch || "-"}</td>
            <td style="color:${m.stockQuantity <= 0 ? '#ef4444' : '#f59e0b'};font-weight:700;">${m.stockQuantity}</td>
            <td>${m.stockQuantity <= 0 ? '<span class="badge badge-danger">OUT</span>' : '<span class="badge badge-warning">LOW</span>'}</td>
          </tr>`).join("")}
          </tbody></table>`;
      }
    }
  } catch (err) {
    console.error("Dashboard load error:", err);
  }
}

function getOrderItemNames(order) {
  const items = order.orderItems || order.items || [];
  if (items.length === 0 && order.prescriptionId) return "📄 Prescription Only Order";
  return items.map(i => i.medicineName || i.name || "Unknown").join(", ");
}

function statusBadge(status) {
  const map = {
    confirmed: ["Confirmed", "badge-info"],
    preparing: ["Preparing", "badge-warning"],
    out_for_delivery: ["Out for Delivery", "badge-purple"],
    delivered: ["Delivered", "badge-success"],
    pending: ["Pending", "badge-warning"],
    pending_verification: ["Pending Scrutiny", "badge-warning"],
    approved: ["Approved", "badge-success"],
    rejected: ["Rejected", "badge-danger"]
  };
  const [label, cls] = map[status] || [status, "badge-info"];
  return `<span class="badge ${cls}">${label}</span>`;
}

/* ═══ INVENTORY ═══ */
let allMedicines = [];

function setupInventory() {
  const search = $("#invSearch");
  const branchFilter = $("#invBranchFilter");
  if (search) search.addEventListener("input", renderInventoryTable);
  if (branchFilter) branchFilter.addEventListener("change", renderInventoryTable);

  // Add Medicine button
  const addBtn = $("#addMedicineBtn");
  if (addBtn) addBtn.addEventListener("click", () => openMedicineModal());

  // Modal close
  const closeBtn = $("#medModalClose");
  const cancelBtn = $("#medModalCancel");
  if (closeBtn) closeBtn.addEventListener("click", closeMedicineModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeMedicineModal);

  // Medicine form submit
  const form = $("#medicineForm");
  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      data.price = Number(data.price || 0);
      data.discountPrice = Number(data.discountPrice || data.price);
      data.stockQuantity = Number(data.stockQuantity || 0);
      data.requiresPrescription = data.requiresPrescription === "true";

      const submitBtn = form.querySelector('button[type="submit"]');
      try {
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Saving..."; }

        if (data.id) {
          // Update
          await apiCall(`/admin/medicines/${data.id}`, { method: "PUT", body: data });
          toast("Medicine updated ✓", "success");
        } else {
          // Create
          delete data.id;
          await apiCall("/admin/medicines", { method: "POST", body: data });
          toast("Medicine added ✓", "success");
        }
        closeMedicineModal();
        loadInventory();
      } catch (err) {
        console.error("Save medicine error:", err);
        toast(err.message || "Error saving medicine", "error");
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Save Medicine"; }
      }
    });
  }
}

async function loadInventory() {
  try {
    allMedicines = await apiCall("/admin/medicines");
    if (!Array.isArray(allMedicines)) allMedicines = [];
    renderInventoryTable();
  } catch (err) {
    console.error("Load inventory error:", err);
    toast("Error loading inventory", "error");
  }
}

function renderInventoryTable() {
  const search = ($("#invSearch")?.value || "").toLowerCase();
  const branch = ($("#invBranchFilter")?.value || "").toLowerCase();

  const filtered = allMedicines.filter(m => {
    const matchText = !search || m.name.toLowerCase().includes(search) ||
      m.manufacturer.toLowerCase().includes(search) ||
      (m.composition || "").toLowerCase().includes(search);
    const matchBranch = !branch || (m.branch || "").toLowerCase().includes(branch);
    return matchText && matchBranch;
  });

  const wrap = $("#inventoryTable");
  if (!wrap) return;

  wrap.innerHTML = `<table>
    <thead><tr>
      <th>S.No</th><th>Name</th><th>Composition</th><th>Manufacturer</th>
      <th>Supplier</th><th>Location</th><th>MRP</th><th>Sell Price</th>
      <th>Stock</th><th>Branch</th><th>Rx</th><th>Actions</th>
    </tr></thead>
    <tbody>
    ${filtered.map((m, i) => `<tr>
      <td>${i + 1}</td>
      <td>
        <div style="display:flex; align-items:center; gap:10px;">
          ${m.imageUrl ? `<img src="${medImgUrl(m.imageUrl)}" style="width:32px; height:32px; border-radius:4px; object-fit:cover; background:#f1f5f9;" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><text y=%2220%22 font-size=%2220%22>💊</text></svg>'">` : '<span style="font-size:1.2rem;">💊</span>'}
          <strong>${m.name}</strong>
        </div>
      </td>
      <td>${m.composition || "-"}</td>
      <td>${m.manufacturer}</td>
      <td>${m.supplier || "-"}</td>
      <td>${m.storageLocation || "-"}</td>
      <td>₹${m.price}</td>
      <td>₹${m.discountPrice}</td>
      <td>${m.stockQuantity <= 0 ? '<span style="color:#ef4444">0</span>' :
        m.stockQuantity <= 10 ? `<span style="color:#f59e0b">${m.stockQuantity}</span>` :
        m.stockQuantity}</td>
      <td>${m.branch || "-"}</td>
      <td>${m.requiresPrescription ? '<span class="badge badge-warning">Yes</span>' : 'No'}</td>
      <td>
        <button class="btn btn-sm btn-secondary" onclick="editMedicine('${m.id}')">✏️</button>
        <button class="btn btn-sm btn-danger" onclick="deleteMedicine('${m.id}')">🗑️</button>
      </td>
    </tr>`).join("")}
    </tbody></table>`;
}

function openMedicineModal(med = null) {
  const modal = $("#medicineModal");
  const title = $("#medModalTitle");
  const form = $("#medicineForm");
  if (!modal || !form) return;

  form.reset();
  if (med) {
    title.textContent = "Edit Medicine";
    form.querySelector('[name="id"]').value = med.id;
    form.querySelector('[name="name"]').value = med.name;
    form.querySelector('[name="manufacturer"]').value = med.manufacturer;
    form.querySelector('[name="composition"]').value = med.composition || "";
    form.querySelector('[name="category"]').value = med.category;
    form.querySelector('[name="imageUrl"]').value = med.imageUrl || "";
    form.querySelector('[name="price"]').value = med.price;
    form.querySelector('[name="discountPrice"]').value = med.discountPrice;
    form.querySelector('[name="stockQuantity"]').value = med.stockQuantity;
    form.querySelector('[name="branch"]').value = med.branch || "Thirupapuliyur";
    form.querySelector('[name="supplier"]').value = med.supplier || "";
    form.querySelector('[name="storageLocation"]').value = med.storageLocation || "";
    form.querySelector('[name="requiresPrescription"]').value = String(med.requiresPrescription);
    
    // Sync Image Preview
    const imgInput = form.querySelector('[name="imageUrl"]');
    updateImagePreview(imgInput, 'med-modal-img-preview');
  } else {
    title.textContent = "Add Medicine";
    form.querySelector('[name="id"]').value = "";
    // Clear Image Preview
    updateImagePreview({ value: '' }, 'med-modal-img-preview');
  }

  modal.style.display = "flex";
}

function closeMedicineModal() {
  const modal = $("#medicineModal");
  if (modal) modal.style.display = "none";
}

// Global edit/delete handlers
window.editMedicine = function(id) {
  const med = allMedicines.find(m => m.id === id);
  if (med) openMedicineModal(med);
};

window.deleteMedicine = async function(id) {
  if (!confirm("Delete this medicine?")) return;
  try {
    await apiCall(`/admin/medicines/${id}`, { method: "DELETE" });
    toast("Medicine deleted", "success");
    loadInventory();
  } catch (err) {
    toast("Error deleting medicine", "error");
  }
};

/* ═══ STOCK ENTRY ═══ */
function setupStockEntry() {
  const extractBtn = $("#extractOcrBtn");
  if (extractBtn) {
    extractBtn.addEventListener("click", async () => {
      const text = $("#ocrTextInput")?.value;
      if (!text?.trim()) { toast("Enter bill text", "error"); return; }

      extractBtn.disabled = true;
      extractBtn.textContent = "Scanning...";

      try {
        const res = await apiCall("/admin/stock/scan", { method: "POST", body: { ocrText: text } });
        const result = $("#ocrResult");
        if (result) {
          result.style.display = "block";
          const form = $("#stockUpdateForm");
          form.querySelector('[name="medicineName"]').value = res.medicineName || "";
          form.querySelector('[name="manufacturer"]').value = res.manufacturer || "";
          form.querySelector('[name="composition"]').value = res.composition || "";
          form.querySelector('[name="stockQuantity"]').value = res.stockQuantity || 1;

          // Look up existing medicine for current stock/price
          const existing = allMedicines.find(m => m.name.toLowerCase() === (res.medicineName||"").toLowerCase());
          const currentDisplay = $("#stock-current-display");
          if (existing) {
            if (currentDisplay) currentDisplay.value = existing.stockQuantity || 0;
            form.querySelector('[name="price"]').value = existing.price || "";
            form.querySelector('[name="discountPrice"]').value = existing.discountPrice || "";
            form.querySelector('[name="category"]').value = existing.category || "General";
            updateImagePreview({ value: existing.imageUrl || "" }, 'stock-update-img-preview');
          } else {
            if (currentDisplay) currentDisplay.value = "New Item";
          }
        }
      } catch (err) {
        toast("Error scanning bill", "error");
      } finally {
        extractBtn.disabled = false;
        extractBtn.textContent = "Extract Details";
      }
    });
  }

  const stockForm = $("#stockUpdateForm");
  if (stockForm) {
    stockForm.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(stockForm);
      const data = Object.fromEntries(fd.entries());
      data.price = Number(data.price || 0);
      data.discountPrice = Number(data.discountPrice || data.price);
      data.stockQuantity = Number(data.stockQuantity || 0);
      data.requiresPrescription = data.requiresPrescription === "true";

      try {
        await apiCall("/admin/stock/update", { method: "POST", body: data });
        toast("Stock updated ✓", "success");
        stockForm.reset();
        const ocrResult = $("#ocrResult");
        if (ocrResult) ocrResult.style.display = "none";
        const ocrInput = $("#ocrTextInput");
        if (ocrInput) ocrInput.value = "";
      } catch (err) {
        toast("Error updating stock", "error");
      }
    });
  }

  // CSV upload
  const csvInput = $("#csvFileInput");
  if (csvInput) {
    csvInput.addEventListener("change", handleCSVUpload);
  }
}

let csvData = [];

function handleCSVUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(evt) {
    const text = evt.target.result;
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) { toast("CSV must have headers + data", "error"); return; }

    const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
    csvData = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map(v => v.trim());
      const row = {};
      headers.forEach((h, idx) => { row[h] = values[idx] || ""; });
      csvData.push(row);
    }

    const preview = $("#csvPreview");
    if (preview) {
      preview.style.display = "block";
      preview.innerHTML = `<p style="font-size:0.85rem;font-weight:600;">${csvData.length} medicines found</p>
        <table><thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>${csvData.slice(0, 5).map(r =>
          `<tr>${headers.map(h => `<td>${r[h] || "-"}</td>`).join("")}</tr>`
        ).join("")}</tbody></table>
        ${csvData.length > 5 ? `<p style="color:#9ca3af;font-size:0.78rem;margin-top:8px;">...and ${csvData.length - 5} more</p>` : ""}`;
    }

    const importBtn = $("#csvImportBtn");
    if (importBtn) importBtn.style.display = "inline-flex";
  };
  reader.readAsText(file);
}

document.addEventListener("DOMContentLoaded", () => {
  const importBtn = $("#csvImportBtn");
  if (importBtn) {
    importBtn.addEventListener("click", async () => {
      importBtn.disabled = true;
      importBtn.textContent = "Importing...";
      let success = 0;
      for (const row of csvData) {
        try {
          await apiCall("/admin/stock/update", {
            method: "POST",
            body: {
              medicineName: row.name || row.medicinename,
              manufacturer: row.manufacturer || "",
              composition: row.composition || "",
              category: row.category || "General",
              price: Number(row.price || 0),
              discountPrice: Number(row.discountprice || row.price || 0),
              stockQuantity: Number(row.stockquantity || row.qty || 0),
              branch: row.branch || "Thirupapuliyur",
              overrideStock: false
            }
          });
          success++;
        } catch (err) { /* skip */ }
      }
      toast(`Imported ${success}/${csvData.length} medicines ✓`, "success");
      importBtn.disabled = false;
      importBtn.textContent = "Import All";
      importBtn.style.display = "none";
      const csvPreview = $("#csvPreview");
      if (csvPreview) csvPreview.style.display = "none";
      csvData = [];
    });
  }
});

/* ═══ ORDERS ═══ */
function setupOrders() {
  const refreshBtn = $("#refreshOrdersBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", loadOrdersList);
}

async function loadOrdersList() {
  try {
    const orders = await apiCall("/admin/orders");
    const ordersList = Array.isArray(orders) ? orders : [];
    const wrap = $("#ordersTable");
    if (!wrap) return;

    if (ordersList.length === 0) {
      wrap.innerHTML = '<p style="color:#9ca3af;font-size:0.85rem;">No orders yet</p>';
      return;
    }

    const statusOptions = ["confirmed", "preparing", "out_for_delivery", "delivered", "rejected"];

    wrap.innerHTML = `<table>
      <thead><tr><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Area</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
      <tbody>
      ${ordersList.reverse().map(o => `<tr>
        <td>#${o.id.slice(-6).toUpperCase()}${o.prescriptionId || o.prescription_id ? ' <span class="badge badge-warning" style="font-size:0.65rem; padding: 2px 6px; margin-left: 8px; vertical-align: middle;">℞ Rx Attached</span>' : ''}</td>
        <td>${(o.userId || o.user_id || "").slice(-6)}</td>
        <td>${getOrderItemNames(o)}</td>
        <td>₹${o.totalPrice || 0}</td>
        <td>${o.paymentMethod || "COD"}</td>
        <td>${o.deliveryArea || o.deliveryType || "Local"}</td>
        <td>${statusBadge(o.orderStatus)}</td>
        <td>${new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
        <td>
          <div style="display:flex;gap:4px;align-items:center;">
            <select class="toolbar-select" data-order-id="${o.id}" data-prev-value="${o.orderStatus}" onchange="updateOrderStatus(this)" style="margin:0;" ${(o.orderStatus === "delivered" || o.orderStatus === "rejected") ? "disabled" : ""}>
              ${statusOptions.map(s => `<option value="${s}" ${o.orderStatus === s ? "selected" : ""}>${s.replace(/_/g, " ")}</option>`).join("")}
            </select>
            <button class="btn btn-sm btn-secondary" onclick="viewOrderDetails('${o.id}')">👁️</button>
          </div>
        </td>
      </tr>`).join("")}
      </tbody></table>`;
  } catch (err) {
    console.error("Load orders error:", err);
    toast("Error loading orders", "error");
  }
}

window.updateOrderStatus = async function(sel) {
  const orderId = sel.dataset.orderId;
  const orderStatus = sel.value;
  const prevValue = sel.dataset.prevValue;

  if (orderStatus === "delivered") {
    if (!confirm("Confirm Order Delivered?")) {
      sel.value = prevValue || "out_for_delivery";
      return;
    }
  }

  try {
    await apiCall(`/admin/orders/${orderId}`, {
      method: "PATCH",
      body: { orderStatus }
    });
    toast("Order status updated ✓", "success");
    loadOrdersList();
    loadPrescriptions();
  } catch (err) {
    toast("Error updating order status", "error");
    sel.value = prevValue;
  }
};

window.approveOrder = async function(id) {
  try {
    await apiCall(`/admin/orders/${id}`, { method: "PATCH", body: { orderStatus: "confirmed" } });
    toast("Order confirmed and customer notified! ✓", "success");
    $("#orderModal").style.display = "none";
    loadOrdersList();
    loadPrescriptions();
  } catch (err) {
    toast("Error confirming order", "error");
  }
};

window.rejectOrder = async function(id) {
  if (!confirm("Reject this order? Customer will be notified of scrutiny found.")) return;
  try {
    await apiCall(`/admin/orders/${id}`, { method: "PATCH", body: { orderStatus: "rejected" } });
    toast("Order rejected: Scrutiny Found notification sent.", "warning");
    $("#orderModal").style.display = "none";
    loadOrdersList();
    loadPrescriptions();
  } catch (err) {
    toast("Error rejecting order", "error");
  }
};

window.viewOrderDetails = async function(id) {
  try {
    const ordersList = await apiCall("/admin/orders");
    const order = ordersList.find(o => o.id === id);
    if (!order) return toast("Order not found", "error");

    const modal = $("#orderModal");
    const content = $("#orderModalContent");
    if (!modal || !content) return;

    const items = order.orderItems || order.items || [];
    const itemsHtml = items.map(i => `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding-bottom:12px; border-bottom:1px dashed var(--border-light);">
        <div style="flex:1;">
          <div style="font-weight:600; color:var(--slate-900); font-size:0.95rem; margin-bottom:2px;">
            ${i.medicineName || i.name || "Item"}
            ${i.requiresPrescription ? '<span class="badge badge-warning" style="font-size:0.6rem; margin-left:6px; vertical-align:middle;">Rx</span>' : ''}
          </div>
          <div style="font-size:0.85rem; color:var(--slate-500);">₹${i.unitPrice || i.price || 0} per unit</div>
        </div>
        <div style="font-weight:600; color:var(--slate-700); background:var(--slate-100); padding:4px 10px; border-radius:12px; font-size:0.85rem; margin-right:16px;">
          x${i.quantity || 1}
        </div>
        <div style="font-weight:700; color:var(--slate-900); font-size:1rem; min-width:60px; text-align:right;">
          ₹${(i.unitPrice || i.price || 0) * (i.quantity || 1)}
        </div>
      </div>
    `).join("");

    content.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:24px;">
        <div style="background:var(--slate-50); padding:16px; border-radius:8px; border:1px solid var(--border-light);">
          <div style="font-size:0.8rem; color:var(--slate-500); margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Order Information</div>
          <div style="font-size:1.1rem; font-weight:800; color:var(--slate-900); margin-bottom:8px;">#${order.id.slice(-6).toUpperCase()}</div>
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px; color:var(--slate-600); font-size:0.9rem;">
            📅 ${new Date(order.createdAt).toLocaleString("en-IN", {dateStyle:"medium", timeStyle:"short"})}
          </div>
          <div>${statusBadge(order.orderStatus)}</div>
        </div>

        <div style="background:var(--slate-50); padding:16px; border-radius:8px; border:1px solid var(--border-light);">
          <div style="font-size:0.8rem; color:var(--slate-500); margin-bottom:4px; text-transform:uppercase; letter-spacing:0.5px; font-weight:600;">Customer & Delivery</div>
          <div style="font-size:0.95rem; font-weight:600; color:var(--slate-900); margin-bottom:6px;">User: ${(order.userId || order.user_id || "").slice(-6)}</div>
          <div style="font-size:0.9rem; color:var(--slate-700); margin-bottom:6px;">📍 Area: ${order.deliveryArea || "Local"}</div>
          <div style="font-size:0.9rem; color:var(--slate-700); margin-bottom:6px;">💳 Payment: <strong>${order.paymentMethod || "COD"}</strong> (${order.paymentStatus || "Pending"})</div>
          ${order.deliveryAddress ? `<div style="font-size:0.85rem; color:var(--slate-500); line-height:1.4;">Addr: ${order.deliveryAddress}</div>` : ""}
        </div>
      </div>

      <div style="background:#fff; border:1px solid var(--border); border-radius:8px; overflow:hidden; margin-bottom:15px;">
        <div style="background:var(--slate-50); padding:12px 16px; border-bottom:1px solid var(--border); font-weight:600; font-size:0.95rem; color:var(--slate-800);">
          Order Items
        </div>
        <div style="padding:16px; max-height:250px; overflow-y:auto;">
          ${itemsHtml.length > 0 ? itemsHtml : '<p style="color:var(--slate-500); font-size:0.9rem; text-align:center; padding:10px 0;">No items found. See prescription below.</p>'}
        </div>
        <div style="background:var(--slate-50); padding:16px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:1rem; font-weight:600; color:var(--slate-700);">Grand Total</span>
          <span style="font-size:1.25rem; font-weight:800; color:var(--primary);">₹${order.totalPrice || 0}</span>
        </div>
      </div>

      ${order.prescriptionId ? `
        <div style="margin-bottom:15px; padding:16px; background:#fff7ed; border:1px dashed #fdba74; border-radius:8px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">
            <span style="font-size:1.1rem;">📸</span>
            <span style="font-size:0.9rem; font-weight:700; color:#c2410c;">Attached Prescription</span>
          </div>
          <div id="orderModalRxPreview" style="text-align:center; background:#ffedd5; padding:10px; border-radius:4px;">
             <p style="font-size:0.8rem; color:#9a3412; margin:0;">Loading prescription image...</p>
          </div>
        </div>
      ` : ""}

      ${order.orderStatus === "pending_verification" ? `
        <div style="margin-top:24px; display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <button class="btn btn-success" style="padding:12px; font-size:1rem;" onclick="approveOrder('${order.id}')">✓ Approve & Confirm</button>
          <button class="btn btn-danger" style="padding:12px; font-size:1rem; background:var(--bg); color:var(--danger); border:1px solid var(--danger);" onclick="rejectOrder('${order.id}')">✗ Reject Order</button>
        </div>
      ` : ""}
    `;

    modal.style.display = "flex";

    // Load prescription image if needed
    if (order.prescriptionId) {
       apiCall("/admin/prescriptions").then(rxs => {
          const rx = rxs.find(r => r.id === order.prescriptionId);
          const preview = $("#orderModalRxPreview");
          if (rx && preview) {
             const url = rx.imageUrl || rx.image_url || rx.file_url;
             preview.innerHTML = `<img src="http://localhost:4000${url}" style="max-width:100%; border-radius:4px; cursor:zoom-in;" onclick="window.open('http://localhost:4000${url}')" />`;
          } else if (preview) {
             preview.innerHTML = `<p style="font-size:0.75rem; color:#ef4444;">Prescription data not found.</p>`;
          }
       });
    }
  } catch (err) {
    toast("Error loading order", "error");
  }
};

document.addEventListener("DOMContentLoaded", () => {
  const closeBtn = $("#orderModalClose");
  if (closeBtn) closeBtn.addEventListener("click", () => { $("#orderModal").style.display = "none"; });
});

/* ═══ PRESCRIPTIONS ═══ */
function setupPrescriptions() {
  const refreshBtn = $("#refreshRxBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", loadPrescriptions);
}

async function loadPrescriptions() {
  try {
    const rxs = await apiCall("/admin/prescriptions");
    const rxsList = Array.isArray(rxs) ? rxs : [];
    const grid = $("#rxCards");
    if (!grid) return;

    if (rxsList.length === 0) {
      grid.innerHTML = '<p style="color:#9ca3af;font-size:0.85rem;padding:20px;">No prescriptions uploaded yet</p>';
      return;
    }

    grid.innerHTML = rxsList.reverse().map(rx => `
      <div class="rx-card">
        <div class="rx-card-header">
          <span><strong>${rx.medicineName || "General"}</strong></span>
          ${statusBadge(rx.status)}
        </div>
        <p>User: ${(rx.userId || rx.user_id || "").slice(-6)}</p>
        <p>Notes: ${rx.notes || "None"}</p>
        <p>Uploaded: ${new Date(rx.uploadedAt || rx.created_at).toLocaleString("en-IN")}</p>
        ${rx.imageUrl || rx.image_url || rx.file_url ?
          `<img src="http://localhost:4000${rx.imageUrl || rx.image_url || rx.file_url}" class="rx-preview" alt="Prescription" onerror="this.style.display='none'" />`
          : ""}
        ${rx.status === "pending" ? `
          <div class="rx-actions">
            <button class="btn btn-sm btn-success" onclick="approveRx('${rx.id}')">✓ Approve</button>
            <button class="btn btn-sm btn-danger" onclick="rejectRx('${rx.id}')">✗ Reject</button>
          </div>
        ` : ""}
      </div>
    `).join("");
  } catch (err) {
    toast("Error loading prescriptions", "error");
  }
}

window.approveRx = async function(id) {
  try {
    await apiCall(`/admin/prescriptions/${id}`, { method: "PATCH", body: { status: "approved" } });
    toast("Prescription approved ✓", "success");
    loadPrescriptions();
    loadOrdersList();
  } catch (err) {
    toast("Error approving prescription", "error");
  }
};

window.rejectRx = async function(id) {
  try {
    await apiCall(`/admin/prescriptions/${id}`, { method: "PATCH", body: { status: "rejected" } });
    toast("Prescription rejected ⚠️", "warning");
    loadPrescriptions();
    loadOrdersList();
  } catch (err) {
    toast("Error rejecting prescription", "error");
  }
};

/* ═══ BANNERS ═══ */
function setupBanners() {
  const form = $("#bannerForm");
  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      try {
        await apiCall("/admin/banners", { method: "POST", body: data });
        toast("Banner added ✓", "success");
        form.reset();
        loadBanners();
      } catch (err) {
        toast("Error adding banner", "error");
      }
    });
  }
}

async function loadBanners() {
  try {
    const banners = await apiCall("/admin/banners");
    const bannersList = Array.isArray(banners) ? banners : [];
    const grid = $("#bannerList");
    if (!grid) return;

    grid.innerHTML = bannersList.map(b => `
      <div class="banner-admin-card">
        ${b.imageUrl ? `<img src="${b.imageUrl}" alt="${b.title}" onerror="this.style.display='none'" />` : '<div style="height:120px;background:#f3f4f8;display:flex;align-items:center;justify-content:center;font-size:2rem;">🖼️</div>'}
        <div class="banner-info">
          <h4>${b.title}</h4>
          <p>${b.description || ""}</p>
          ${b.expiryDate ? `<p style="font-size:0.72rem;color:#9ca3af;">Expires: ${b.expiryDate}</p>` : ""}
        </div>
        <button class="banner-delete" onclick="deleteBanner('${b.id}')">✕</button>
      </div>
    `).join("");
  } catch (err) {
    toast("Error loading banners", "error");
  }
}

window.deleteBanner = async function(id) {
  if (!confirm("Delete this banner?")) return;
  try {
    await apiCall(`/admin/banners/${id}`, { method: "DELETE" });
    toast("Banner deleted", "success");
    loadBanners();
  } catch (err) {
    toast("Error deleting banner", "error");
  }
};

/* ═══ DOCTOR STATUS ═══ */
function setupDoctor() {
  const form = $("#doctorForm");
  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      data.active = data.active === "true";
      try {
        await apiCall("/admin/doctor-status", { method: "PUT", body: data });
        toast("Doctor status updated ✓", "success");
        loadDoctorStatus();
      } catch (err) {
        toast("Error updating doctor status", "error");
      }
    });
  }
}

async function loadDoctorStatus() {
  try {
    const status = await apiCall("/admin/doctor-status");
    const card = $("#doctorCurrentStatus");
    const form = $("#doctorForm");
    if (!card) return;

    const isActive = status.active === true;
    card.className = `toggle-status ${isActive ? "active-toggle" : "inactive-toggle"}`;
    card.innerHTML = isActive
      ? `✅ <strong>${status.doctorName || "Doctor"}</strong> is currently AVAILABLE<br><span style="font-size:0.85rem;font-weight:400;color:inherit;opacity:0.9;">${status.specialty || "Specialty"} | ${status.timings || "Timings"}</span>`
      : `❌ <strong>${status.doctorName || "Doctor"}</strong> is NOT AVAILABLE<br><span style="font-size:0.85rem;font-weight:400;color:inherit;opacity:0.9;">${status.specialty || "Specialty"} | ${status.timings || "Timings"}</span>`;

    if (form) {
      form.querySelector('[name="doctorName"]').value = status.doctorName || "";
      form.querySelector('[name="specialty"]').value = status.specialty || "";
      form.querySelector('[name="timings"]').value = status.timings || "";
      form.querySelector('[name="active"]').value = String(isActive);
    }
  } catch (err) {
    console.error("Load doctor status error:", err);
  }
}

/* ═══ HEALTH SERVICES ═══ */
let allHealthServices = [];

function setupHealthServices() {
  const addBtn = $("#addHealthServiceBtn");
  const modal = $("#healthServiceModal");
  const form = $("#healthServiceForm");

  if (addBtn) addBtn.addEventListener("click", () => {
    if(form) {
        form.reset();
        form.querySelector('[name="id"]')?.remove();
    }
    const title = $("#hsModalTitle");
    if(title) title.textContent = "Add Health Service";
    if(modal) modal.style.display = "flex";
  });

  const closeBtn = $("#hsModalClose");
  const cancelBtn = $("#hsModalCancel");
  const close = () => { if (modal) modal.style.display = "none"; };
  if (closeBtn) closeBtn.addEventListener("click", close);
  if (cancelBtn) cancelBtn.addEventListener("click", close);

  if (form) {
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      data.active = data.active === "true";
      try {
        if (data.id) {
          await apiCall(`/admin/health-services/${data.id}`, { method: "PUT", body: data });
          toast("Service updated ✓", "success");
        } else {
          delete data.id;
          await apiCall("/admin/health-services", { method: "POST", body: data });
          toast("Service added ✓", "success");
        }
        close();
        loadHealthServices();
      } catch (err) {
        toast("Error saving service", "error");
      }
    });
  }
}

async function loadHealthServices() {
  try {
    const services = await apiCall("/admin/health-services");
    allHealthServices = Array.isArray(services) ? services : [];
    const list = $("#healthServicesList");
    if (!list) return;

    if (allHealthServices.length === 0) {
      list.innerHTML = '<p style="color:#9ca3af;font-size:0.85rem;">No health services added yet</p>';
      return;
    }

    list.innerHTML = allHealthServices.map(s => `
      <div class="hs-admin-item">
        <span class="hs-admin-icon">${s.icon}</span>
        <div class="hs-admin-info" style="flex:1;">
          <h4>${s.title}</h4>
          <p>${s.description}</p>
          <p>Price: <strong>${s.price}</strong> • ${s.availableAt}</p>
          ${s.expiryDate ? `<p style="font-size:0.72rem;color:#9ca3af;">Expires: ${s.expiryDate}</p>` : ""}
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px;">
          <label class="toggle-switch">
            <input type="checkbox" ${s.active ? "checked" : ""} onchange="toggleHealthService('${s.id}', this.checked)" />
            <span class="toggle-slider"></span>
          </label>
          <div style="display:flex;gap:4px;">
            <button class="btn btn-sm btn-secondary" onclick="editHealthService('${s.id}')">✏️</button>
            <button class="btn btn-sm btn-danger" onclick="deleteHealthService('${s.id}')">🗑️</button>
          </div>
        </div>
      </div>
    `).join("");
  } catch (err) {
    toast("Error loading health services", "error");
  }
}

window.toggleHealthService = async function(id, active) {
  try {
    await apiCall(`/admin/health-services/${id}`, { method: "PUT", body: { active } });
    toast(`Service ${active ? "enabled" : "disabled"} ✓`, "success");
  } catch (err) {
    toast("Error updating service", "error");
  }
};

window.editHealthService = function(id) {
  const s = allHealthServices.find(x => x.id === id);
  if (!s) return;
  const form = $("#healthServiceForm");
  const modal = $("#healthServiceModal");
  if (!form || !modal) return;
  
  if (!form.querySelector('[name="id"]')) {
    form.insertAdjacentHTML('afterbegin', '<input type="hidden" name="id" />');
  }
  form.querySelector('[name="id"]').value = s.id;
  form.querySelector('[name="title"]').value = s.title || "";
  form.querySelector('[name="description"]').value = s.description || "";
  form.querySelector('[name="icon"]').value = s.icon || "❤️";
  form.querySelector('[name="price"]').value = s.price || "";
  form.querySelector('[name="availableAt"]').value = s.availableAt || "";
  form.querySelector('[name="active"]').value = String(s.active === true);
  
  const title = $("#hsModalTitle");
  if(title) title.textContent = "Edit Health Service";
  modal.style.display = "flex";
};

window.deleteHealthService = async function(id) {
  if (!confirm("Delete this service?")) return;
  try {
    await apiCall(`/admin/health-services/${id}`, { method: "DELETE" });
    toast("Service deleted", "success");
    loadHealthServices();
  } catch (err) {
    toast("Error deleting service", "error");
  }
};

/* ═══ MEDICINE HISTORY ═══ */
function setupMedicineHistory() {
  const btn = $("#searchMedicineHistoryBtn");
  const input = $("#medicineHistorySearch");
  if (btn && input) {
    btn.addEventListener("click", loadMedicineHistory);
    input.addEventListener("keypress", e => { if (e.key === "Enter") loadMedicineHistory(); });
  }
}

async function loadMedicineHistory() {
  const q = $("#medicineHistorySearch")?.value || "";
  if (!q) return;
  
  try {
    const results = await apiCall(`/admin/medicine-history?q=${encodeURIComponent(q)}`);
    const container = $("#medicineHistoryResults");
    if (!container) return;
    
    if (!results || results.length === 0) {
      container.innerHTML = `<p style="color:#9ca3af; font-size:0.85rem; padding:10px;">No order history found for "${q}".</p>`;
      return;
    }
    
    container.innerHTML = results.map(h => `
      <div class="history-card">
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <strong>${h.name}</strong>
            <p style="font-weight:600; color:var(--primary);">${h.phone}</p>
          </div>
          <div style="text-align:right;">
             <p style="font-size:0.7rem;">Last Ordered</p>
             <p style="font-weight:600;">${new Date(h.lastOrderDate).toLocaleDateString("en-IN")}</p>
          </div>
        </div>
        <div class="history-metrics">
          <span>📦 Total Quantity Ordered: ${h.quantityOrdered}</span>
        </div>
      </div>
    `).join("");
  } catch (err) {
    toast("Error searching medicine history", "error");
  }
}

/* ═══ CUSTOMERS ═══ */
function setupCustomerList() {
  const input = $("#customerSearchInput");
  if (input) {
    let deb;
    input.addEventListener("input", () => {
      clearTimeout(deb);
      deb = setTimeout(loadCustomersList, 400);
    });
  }
}

async function loadCustomersList() {
  const q = $("#customerSearchInput")?.value || "";
  try {
    const customers = await apiCall(`/admin/customers?q=${encodeURIComponent(q)}`);
    const grid = $("#customerGrid");
    if (!grid) return;
    
    if (!customers || customers.length === 0) {
      grid.innerHTML = '<p style="color:#9ca3af; font-size:0.85rem; padding:20px;">No customers found.</p>';
      return;
    }
    
    grid.innerHTML = customers.map(c => `
      <div class="customer-card">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
          <div title="View Purchase History" onclick="viewCustomerHistory('${c.id}', '${c.name.replace(/'/g, "\\'")}')" style="width:40px; height:40px; border-radius:50%; background:var(--primary-light); display:flex; align-items:center; justify-content:center; font-weight:800; color:var(--primary-dark); cursor:pointer; transition:transform 0.2s;">
            ${c.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h4 style="margin:0; font-size:1rem;">${c.name}</h4>
            <p style="margin:0; font-size:0.8rem; color:var(--slate-500);">${c.phone}</p>
          </div>
        </div>
        <div style="font-size:0.82rem; color:var(--slate-600); margin-bottom:10px;">
          <strong>Address:</strong> ${c.address}
        </div>
        <div style="display:flex; justify-content:space-between; margin-top:auto; padding-top:10px; border-top:1px solid #f1f5f9; font-size:0.8rem;">
          <span>🛍️ Orders: <strong>${c.totalOrders}</strong></span>
          <span>📅 Last: <strong>${c.lastOrderDate ? new Date(c.lastOrderDate).toLocaleDateString("en-IN") : 'Never'}</strong></span>
        </div>
      </div>
    `).join("");
  } catch (err) {
    toast("Error loading customers", "error");
  }
}

window.viewCustomerHistory = async function(userId, userName) {
  const modal = $("#customerHistoryModal");
  const title = $("#customerHistoryModalTitle");
  const content = $("#customerHistoryModalContent");
  if (!modal || !content) return;

  title.textContent = `${userName}'s Purchase History`;
  content.innerHTML = '<p style="text-align:center; color:#64748b;">Loading purchase history...</p>';
  modal.style.display = "flex";

  try {
    const orders = await apiCall("/admin/orders");
    const userOrders = orders.filter(o => o.userId === userId || o.user_id === userId).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    if (userOrders.length === 0) {
      content.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">No actual orders found for this customer.</p>';
      return;
    }

    content.innerHTML = userOrders.map(o => {
      const items = o.orderItems || o.items || [];
      const itemsHtml = items.map(i => `
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.85rem;">
          <div><span style="font-weight:600;">${i.quantity || 1}x</span> ${i.medicineName || "Item"}</div>
          <div>₹${(i.unitPrice || 0) * (i.quantity || 1)}</div>
        </div>
      `).join("");

      return `
        <div style="border:1px solid #e2e8f0; border-radius:8px; padding:12px; margin-bottom:12px; background:#f8fafc;">
          <div style="display:flex; justify-content:space-between; border-bottom:1px solid #cbd5e1; padding-bottom:8px; margin-bottom:8px;">
            <div style="font-weight:700; color:var(--slate-800);">Order #${o.id.slice(-6).toUpperCase()}</div>
            <div style="font-size:0.8rem; color:var(--slate-500);">${new Date(o.createdAt).toLocaleDateString("en-IN")}</div>
          </div>
          <div style="margin-bottom:8px;">${itemsHtml || '<div style="font-size:0.85rem; color:#64748b;">📄 Prescription Only Order</div>'}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px dashed #cbd5e1; padding-top:8px;">
            <div style="font-size:0.8rem;">${statusBadge(o.orderStatus)}</div>
            <div style="font-weight:700; color:var(--primary); font-size:1rem;">₹${o.totalPrice || 0}</div>
          </div>
        </div>
      `;
    }).join("");
  } catch (err) {
    content.innerHTML = '<p style="text-align:center; color:#ef4444; padding:20px;">Failed to load purchase history.</p>';
    toast("Error loading purchase history", "error");
  }
};

/* ═══════════════════════════════════════════
   REAL-TIME ORDER NOTIFICATIONS (Socket.IO)
   Swiggy-style alarm + full-screen overlay
   ═══════════════════════════════════════════ */

(function() {
  // ── Alarm Sound System (Web Audio API) ──
  let audioCtx = null;
  let alarmInterval = null;
  let isAlarmPlaying = false;

  function getAudioContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  function playAlarmBeep() {
    try {
      const ctx = getAudioContext();
      if (ctx.state === "suspended") ctx.resume();

      // Create a two-tone alert (like Swiggy's restaurant notification)
      const now = ctx.currentTime;

      // Tone 1 — High pitch
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "square";
      osc1.frequency.setValueAtTime(880, now);
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.25);

      // Tone 2 — Higher pitch (after 0.3s)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "square";
      osc2.frequency.setValueAtTime(1100, now + 0.3);
      gain2.gain.setValueAtTime(0.3, now + 0.3);
      gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.3);
      osc2.stop(now + 0.55);

      // Tone 3 — Highest pitch (after 0.6s)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.type = "square";
      osc3.frequency.setValueAtTime(1320, now + 0.6);
      gain3.gain.setValueAtTime(0.35, now + 0.6);
      gain3.gain.exponentialRampToValueAtTime(0.01, now + 0.9);
      osc3.connect(gain3);
      gain3.connect(ctx.destination);
      osc3.start(now + 0.6);
      osc3.stop(now + 0.9);
    } catch (e) {
      console.warn("[ALARM] Audio playback failed:", e);
    }
  }

  function startAlarm() {
    if (isAlarmPlaying) return;
    isAlarmPlaying = true;
    playAlarmBeep(); // Play immediately
    alarmInterval = setInterval(playAlarmBeep, 1500); // Loop every 1.5 seconds
    console.log("[ALARM] Started looping alarm");
  }

  function stopAlarm() {
    isAlarmPlaying = false;
    if (alarmInterval) {
      clearInterval(alarmInterval);
      alarmInterval = null;
    }
    console.log("[ALARM] Stopped alarm");
  }

  // ── Order Notification Queue ──
  let orderQueue = [];

  function showOrderNotification(order) {
    orderQueue.push(order);
    if (orderQueue.length === 1) {
      displayCurrentOrder();
    }
    startAlarm();
  }

  function displayCurrentOrder() {
    if (orderQueue.length === 0) return;

    const order = orderQueue[0];
    const overlay = $("#newOrderOverlay");
    const details = $("#newOrderDetails");
    if (!overlay || !details) return;

    const items = order.orderItems || [];
    const itemsList = items.length > 0
      ? items.map(i => `${i.medicineName || "Item"} × ${i.quantity || 1}`).join(", ")
      : "Prescription Order";

    details.innerHTML = `
      <div class="order-detail-row">
        <span class="order-detail-label">Order ID</span>
        <span class="order-detail-value">#${order.id.slice(-6).toUpperCase()}</span>
      </div>
      <div class="order-detail-row">
        <span class="order-detail-label">Items</span>
        <span class="order-detail-value" style="max-width:200px; text-align:right;">${itemsList}</span>
      </div>
      <div class="order-detail-row">
        <span class="order-detail-label">Payment</span>
        <span class="order-detail-value">${order.paymentMethod || "COD"}</span>
      </div>
      <div class="order-detail-row">
        <span class="order-detail-label">Delivery</span>
        <span class="order-detail-value">${order.deliveryType || "Local"}</span>
      </div>
      <div class="order-detail-row order-total-row">
        <span class="order-detail-label">Total Amount</span>
        <span class="order-detail-value">₹${order.totalPrice || 0}</span>
      </div>
    `;

    // Show queue badge if multiple orders
    const existingBadge = overlay.querySelector(".new-order-queue-badge");
    if (existingBadge) existingBadge.remove();
    if (orderQueue.length > 1) {
      const badge = document.createElement("div");
      badge.className = "new-order-queue-badge";
      badge.textContent = orderQueue.length;
      overlay.querySelector(".new-order-card").appendChild(badge);
    }

    overlay.style.display = "flex";
  }

  function acknowledgeOrder() {
    orderQueue.shift(); // Remove the acknowledged order

    if (orderQueue.length > 0) {
      // Show next order in queue
      displayCurrentOrder();
    } else {
      // All orders acknowledged — hide overlay and stop alarm
      const overlay = $("#newOrderOverlay");
      if (overlay) overlay.style.display = "none";
      stopAlarm();
    }

    // Refresh dashboard data silently
    loadDashboard();
    loadOrdersList();
  }

  // ── Acknowledge Button ──
  document.addEventListener("DOMContentLoaded", () => {
    const ackBtn = $("#acknowledgeOrderBtn");
    if (ackBtn) {
      ackBtn.addEventListener("click", acknowledgeOrder);
    }
  });

  // ── Socket.IO Connection ──
  function initSocket() {
    // socket.io client auto-loaded from /socket.io/socket.io.js served by the API
    if (typeof io === "undefined") {
      console.warn("[SOCKET] socket.io client not loaded. Falling back to polling.");
      // Fallback: poll every 15 seconds for new orders
      startPollingFallback();
      return;
    }

    const API_HOST = window.location.hostname;
    const socket = io(`http://${API_HOST}:4000`, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000
    });

    const statusEl = $("#socketStatus");
    const statusText = $("#socketStatusText");

    socket.on("connect", () => {
      console.log("[SOCKET] Connected:", socket.id);
      if (statusEl) { statusEl.className = "socket-status connected"; }
      if (statusText) { statusText.textContent = "Live"; }
    });

    socket.on("disconnect", (reason) => {
      console.log("[SOCKET] Disconnected:", reason);
      if (statusEl) { statusEl.className = "socket-status disconnected"; }
      if (statusText) { statusText.textContent = "Reconnecting..."; }
    });

    socket.on("connect_error", (err) => {
      console.warn("[SOCKET] Connection error:", err.message);
      if (statusEl) { statusEl.className = "socket-status disconnected"; }
      if (statusText) { statusText.textContent = "Offline"; }
    });

    // ── Handle New Order Event ──
    socket.on("new_order", (order) => {
      console.log("[SOCKET] New order received:", order.id);
      showOrderNotification(order);
    });
  }

  // ── Polling Fallback (if socket.io fails to load) ──
  let lastKnownOrderCount = -1;

  function startPollingFallback() {
    console.log("[POLL] Starting polling fallback (every 15s)");
    setInterval(async () => {
      try {
        if (!token) return; // Not logged in
        const orders = await apiCall("/admin/orders").catch(() => []);
        const ordersList = Array.isArray(orders) ? orders : [];

        if (lastKnownOrderCount === -1) {
          lastKnownOrderCount = ordersList.length;
          return;
        }

        if (ordersList.length > lastKnownOrderCount) {
          // New order(s) detected!
          const newOrders = ordersList.slice(lastKnownOrderCount);
          for (const order of newOrders) {
            showOrderNotification(order);
          }
        }
        lastKnownOrderCount = ordersList.length;
      } catch (e) {
        // Silent fail for polling
      }
    }, 15000);
  }

  // ── Initialize when DOM is ready ──
  document.addEventListener("DOMContentLoaded", () => {
    // Small delay to let the page finish loading
    setTimeout(initSocket, 1000);
  });
})();
