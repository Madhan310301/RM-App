const state = {
  customerToken: "",
  adminToken: "",
  medicines: [],
  cart: [],
  cameraStream: null
};

function $(id) {
  return document.getElementById(id);
}

async function api(path, { method = "GET", body, token, isForm } = {}) {
  const headers = {};
  if (!isForm) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}

function renderTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(btn.dataset.tab).classList.add("active");
    });
  });
}

function medicineCard(med, forAdmin = false) {
  const item = document.createElement("div");
  item.className = "panel-item";
  item.innerHTML = `
    <h4>${med.name}</h4>
    <p>${med.manufacturer}</p>
    <p>MRP: INR ${med.price} | Offer: INR ${med.discountPrice}</p>
    <p>Stock: ${med.stockQuantity} | Rx: ${med.requiresPrescription ? "Yes" : "No"}</p>
  `;

  if (forAdmin) {
    const row = document.createElement("div");
    row.className = "row";

    const del = document.createElement("button");
    del.className = "danger";
    del.textContent = "Delete";
    del.onclick = async () => {
      try {
        await api(`/api/admin/medicines/${med.id}`, {
          method: "DELETE",
          token: state.adminToken
        });
        await loadAdminInventory();
        await loadPublicMedicines();
      } catch (err) {
        alert(err.message);
      }
    };

    row.appendChild(del);
    item.appendChild(row);
    return item;
  }

  const add = document.createElement("button");
  add.textContent = "Add to Cart";
  add.onclick = () => {
    const existing = state.cart.find((c) => c.medicineId === med.id);
    if (existing) {
      existing.quantity += 1;
    } else {
      state.cart.push({ medicineId: med.id, name: med.name, quantity: 1, price: med.discountPrice });
    }
    renderCart();
  };

  item.appendChild(add);
  return item;
}

function renderCart() {
  const root = $("cartList");
  root.innerHTML = "";
  let total = 0;

  state.cart.forEach((c) => {
    total += c.quantity * c.price;
    const row = document.createElement("div");
    row.className = "panel-item";
    row.innerHTML = `
      <strong>${c.name}</strong>
      <p>Qty: ${c.quantity} | Unit: INR ${c.price}</p>
    `;

    const controls = document.createElement("div");
    controls.className = "row";

    const plus = document.createElement("button");
    plus.textContent = "+";
    plus.onclick = () => {
      c.quantity += 1;
      renderCart();
    };

    const minus = document.createElement("button");
    minus.className = "secondary";
    minus.textContent = "-";
    minus.onclick = () => {
      c.quantity -= 1;
      if (c.quantity <= 0) {
        state.cart = state.cart.filter((x) => x.medicineId !== c.medicineId);
      }
      renderCart();
    };

    controls.appendChild(plus);
    controls.appendChild(minus);
    row.appendChild(controls);
    root.appendChild(row);
  });

  const totalNode = document.createElement("div");
  totalNode.className = "panel-item";
  totalNode.innerHTML = `<strong>Total: INR ${total}</strong>`;
  root.appendChild(totalNode);
}

async function loadPublicMedicines() {
  const query = $("searchInput").value.trim();
  const meds = await api(`/api/public/medicines?q=${encodeURIComponent(query)}`);
  state.medicines = meds;
  const root = $("medicineList");
  root.innerHTML = "";
  meds.forEach((m) => root.appendChild(medicineCard(m)));
}

async function loadBannersAndDoctor() {
  const [banners, doctor] = await Promise.all([
    api("/api/public/banners"),
    api("/api/public/doctor-status")
  ]);

  const bannerRoot = $("bannerList");
  bannerRoot.innerHTML = "";
  banners.forEach((b) => {
    const el = document.createElement("div");
    el.className = "panel-item";
    el.innerHTML = `
      <img class="banner-image" src="${b.imageUrl}" alt="banner" />
      <h4>${b.title}</h4>
      <p>${b.description || ""}</p>
      <small>Expiry: ${b.expiryDate || "N/A"}</small>
    `;
    bannerRoot.appendChild(el);
  });

  $("doctorStatusCard").innerHTML = `
    <h3>${doctor.active ? "Doctor Available Today" : "Doctor Not Available Today"}</h3>
    <p>${doctor.doctorName}</p>
    <small>Updated: ${new Date(doctor.updatedAt).toLocaleString()}</small>
  `;
}

function bindCustomerAuth() {
  $("customerLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const payload = Object.fromEntries(form.entries());

    try {
      await api("/api/auth/customer/request-otp", {
        method: "POST",
        body: { phone: payload.phone }
      });

      const verify = await api("/api/auth/customer/verify-otp", {
        method: "POST",
        body: payload
      });

      state.customerToken = verify.token;
      $("customerLoginMsg").textContent = `Logged in as ${verify.user.name}`;
      loadMyOrders();
    } catch (err) {
      $("customerLoginMsg").textContent = err.message;
    }
  });
}

function bindOrderAndRx() {
  $("placeOrderBtn").addEventListener("click", async () => {
    if (!state.customerToken) {
      $("orderMsg").textContent = "Please login as customer first.";
      return;
    }
    if (state.cart.length === 0) {
      $("orderMsg").textContent = "Cart is empty.";
      return;
    }

    try {
      const order = await api("/api/customer/orders", {
        method: "POST",
        token: state.customerToken,
        body: {
          items: state.cart.map((c) => ({ medicineId: c.medicineId, quantity: c.quantity })),
          paymentMethod: "COD",
          deliveryAddress: "Cuddalore"
        }
      });
      $("orderMsg").textContent = `Order created: ${order.id}`;
      state.cart = [];
      renderCart();
      loadMyOrders();
    } catch (err) {
      $("orderMsg").textContent = err.message;
    }
  });

  $("rxForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.customerToken) {
      $("rxMsg").textContent = "Please login first.";
      return;
    }

    try {
      const formData = new FormData(e.target);
      const uploaded = await api("/api/customer/prescriptions", {
        method: "POST",
        token: state.customerToken,
        body: formData,
        isForm: true
      });
      $("rxMsg").textContent = `Uploaded. Status: ${uploaded.status}`;
      e.target.reset();
      loadAdminPrescriptions();
    } catch (err) {
      $("rxMsg").textContent = err.message;
    }
  });

  $("refreshMyOrders").addEventListener("click", loadMyOrders);
}

async function loadMyOrders() {
  const root = $("myOrders");
  root.innerHTML = "";
  if (!state.customerToken) {
    root.innerHTML = "<p class='muted'>Login to view your orders.</p>";
    return;
  }

  try {
    const orders = await api("/api/customer/orders", { token: state.customerToken });
    if (!orders.length) {
      root.innerHTML = "<p class='muted'>No orders yet.</p>";
      return;
    }

    orders.forEach((o) => {
      const el = document.createElement("div");
      el.className = "panel-item";
      el.innerHTML = `
        <strong>${o.id}</strong>
        <p>Status: ${o.orderStatus}</p>
        <p>Payment: ${o.paymentStatus}</p>
        <p>Total: INR ${o.totalPrice}</p>
      `;
      root.appendChild(el);
    });
  } catch (err) {
    root.innerHTML = `<p class='muted'>${err.message}</p>`;
  }
}

function bindAdminAuth() {
  $("adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target).entries());

    try {
      const logged = await api("/api/auth/admin/login", { method: "POST", body: payload });
      state.adminToken = logged.token;
      $("adminLoginMsg").textContent = `Logged in as ${logged.admin.name}`;
      await Promise.all([
        loadAdminInventory(),
        loadAdminPrescriptions(),
        loadAdminOrders(),
        loadAdminBanners(),
        loadDoctorAdmin()
      ]);
    } catch (err) {
      $("adminLoginMsg").textContent = err.message;
    }
  });
}

async function loadDoctorAdmin() {
  if (!state.adminToken) return;
  const doctor = await api("/api/admin/doctor-status", { token: state.adminToken });
  $("doctorName").value = doctor.doctorName;
  $("doctorActive").value = String(doctor.active);
}

function bindDoctorToggle() {
  $("updateDoctorBtn").addEventListener("click", async () => {
    if (!state.adminToken) {
      $("doctorUpdateMsg").textContent = "Login as admin first.";
      return;
    }

    try {
      await api("/api/admin/doctor-status", {
        method: "PUT",
        token: state.adminToken,
        body: {
          doctorName: $("doctorName").value,
          active: $("doctorActive").value === "true"
        }
      });
      $("doctorUpdateMsg").textContent = "Doctor status updated";
      loadBannersAndDoctor();
    } catch (err) {
      $("doctorUpdateMsg").textContent = err.message;
    }
  });
}

function bindInventoryForm() {
  $("medicineForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.adminToken) {
      alert("Login as admin first");
      return;
    }

    const raw = Object.fromEntries(new FormData(e.target).entries());
    raw.price = Number(raw.price);
    raw.discountPrice = Number(raw.discountPrice);
    raw.stockQuantity = Number(raw.stockQuantity);
    raw.requiresPrescription = raw.requiresPrescription === "true";

    try {
      await api("/api/admin/medicines", {
        method: "POST",
        token: state.adminToken,
        body: raw
      });
      e.target.reset();
      await loadAdminInventory();
      await loadPublicMedicines();
    } catch (err) {
      alert(err.message);
    }
  });
}

async function loadAdminInventory() {
  const root = $("inventoryTable");
  root.innerHTML = "";
  if (!state.adminToken) return;

  const meds = await api("/api/admin/medicines", { token: state.adminToken });
  meds.forEach((m) => root.appendChild(medicineCard(m, true)));
}

function bindStockCameraAndOcr() {
  $("startCameraBtn").addEventListener("click", async () => {
    try {
      state.cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
      $("cameraPreview").srcObject = state.cameraStream;
      $("stockMsg").textContent = "Camera started";
    } catch (err) {
      $("stockMsg").textContent = "Unable to access camera";
    }
  });

  $("stopCameraBtn").addEventListener("click", () => {
    if (!state.cameraStream) return;
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
    $("cameraPreview").srcObject = null;
    $("stockMsg").textContent = "Camera stopped";
  });

  $("extractOcrBtn").addEventListener("click", async () => {
    if (!state.adminToken) {
      $("stockMsg").textContent = "Login as admin first.";
      return;
    }

    try {
      const parsed = await api("/api/admin/stock/scan", {
        method: "POST",
        token: state.adminToken,
        body: { ocrText: $("ocrText").value }
      });
      const form = $("stockForm");
      form.medicineName.value = parsed.medicineName;
      form.manufacturer.value = parsed.manufacturer;
      form.composition.value = parsed.composition;
      $("stockMsg").textContent = "OCR extracted. Confirm price and stock.";
    } catch (err) {
      $("stockMsg").textContent = err.message;
    }
  });

  $("stockForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.adminToken) {
      $("stockMsg").textContent = "Login as admin first.";
      return;
    }

    const raw = Object.fromEntries(new FormData(e.target).entries());
    raw.price = Number(raw.price);
    raw.discountPrice = Number(raw.discountPrice);
    raw.stockQuantity = Number(raw.stockQuantity);
    raw.requiresPrescription = raw.requiresPrescription === "true";

    try {
      await api("/api/admin/stock/update", {
        method: "POST",
        token: state.adminToken,
        body: raw
      });
      $("stockMsg").textContent = "Stock updated";
      await loadAdminInventory();
      await loadPublicMedicines();
      e.target.reset();
    } catch (err) {
      $("stockMsg").textContent = err.message;
    }
  });
}

function bindBannerForm() {
  $("bannerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.adminToken) {
      alert("Login as admin first");
      return;
    }

    const payload = Object.fromEntries(new FormData(e.target).entries());
    try {
      await api("/api/admin/banners", {
        method: "POST",
        token: state.adminToken,
        body: payload
      });
      e.target.reset();
      await loadAdminBanners();
      await loadBannersAndDoctor();
    } catch (err) {
      alert(err.message);
    }
  });
}

async function loadAdminBanners() {
  const root = $("bannerAdminList");
  root.innerHTML = "";
  if (!state.adminToken) return;

  const banners = await api("/api/admin/banners", { token: state.adminToken });
  banners.forEach((b) => {
    const el = document.createElement("div");
    el.className = "panel-item";
    el.innerHTML = `<strong>${b.title}</strong><p>${b.description || ""}</p>`;

    const del = document.createElement("button");
    del.className = "danger";
    del.textContent = "Delete";
    del.onclick = async () => {
      await api(`/api/admin/banners/${b.id}`, { method: "DELETE", token: state.adminToken });
      await loadAdminBanners();
      await loadBannersAndDoctor();
    };

    el.appendChild(del);
    root.appendChild(el);
  });
}

async function loadAdminPrescriptions() {
  const root = $("rxAdminList");
  root.innerHTML = "";
  if (!state.adminToken) return;

  const list = await api("/api/admin/prescriptions", { token: state.adminToken });
  if (!list.length) {
    root.innerHTML = "<p class='muted'>No prescriptions</p>";
    return;
  }

  list.forEach((rx) => {
    const el = document.createElement("div");
    el.className = "panel-item";
    el.innerHTML = `
      <strong>${rx.medicineName}</strong>
      <p>Status: ${rx.status}</p>
      <a href="${rx.imageUrl}" target="_blank" rel="noreferrer">View File</a>
    `;

    if (rx.status === "pending") {
      const row = document.createElement("div");
      row.className = "row";

      const approve = document.createElement("button");
      approve.textContent = "Approve";
      approve.onclick = async () => {
        await api(`/api/admin/prescriptions/${rx.id}`, {
          method: "PATCH",
          token: state.adminToken,
          body: { status: "approved" }
        });
        loadAdminPrescriptions();
      };

      const reject = document.createElement("button");
      reject.className = "danger";
      reject.textContent = "Reject";
      reject.onclick = async () => {
        await api(`/api/admin/prescriptions/${rx.id}`, {
          method: "PATCH",
          token: state.adminToken,
          body: { status: "rejected" }
        });
        loadAdminPrescriptions();
      };

      row.appendChild(approve);
      row.appendChild(reject);
      el.appendChild(row);
    }

    root.appendChild(el);
  });
}

async function loadAdminOrders() {
  const root = $("adminOrders");
  root.innerHTML = "";
  if (!state.adminToken) return;

  const orders = await api("/api/admin/orders", { token: state.adminToken });
  if (!orders.length) {
    root.innerHTML = "<p class='muted'>No orders</p>";
    return;
  }

  orders.forEach((o) => {
    const el = document.createElement("div");
    el.className = "panel-item";
    el.innerHTML = `
      <strong>${o.id}</strong>
      <p>Status: ${o.orderStatus}</p>
      <p>Total: INR ${o.totalPrice}</p>
    `;

    const select = document.createElement("select");
    ["confirmed", "preparing", "out_for_delivery", "delivered"].forEach((s) => {
      const option = document.createElement("option");
      option.value = s;
      option.textContent = s;
      if (o.orderStatus === s) option.selected = true;
      select.appendChild(option);
    });

    const update = document.createElement("button");
    update.textContent = "Update";
    update.onclick = async () => {
      await api(`/api/admin/orders/${o.id}`, {
        method: "PATCH",
        token: state.adminToken,
        body: { orderStatus: select.value }
      });
      loadAdminOrders();
      loadMyOrders();
    };

    const row = document.createElement("div");
    row.className = "row";
    row.appendChild(select);
    row.appendChild(update);
    el.appendChild(row);
    root.appendChild(el);
  });
}

function bindRefreshButtons() {
  $("refreshRxBtn").addEventListener("click", loadAdminPrescriptions);
  $("refreshOrdersBtn").addEventListener("click", loadAdminOrders);
  $("searchBtn").addEventListener("click", loadPublicMedicines);
}

async function init() {
  renderTabs();
  bindCustomerAuth();
  bindOrderAndRx();
  bindAdminAuth();
  bindDoctorToggle();
  bindInventoryForm();
  bindStockCameraAndOcr();
  bindBannerForm();
  bindRefreshButtons();
  renderCart();

  await Promise.all([loadPublicMedicines(), loadBannersAndDoctor()]);
}

init();
