const http = require('http');

async function test() {
  const loginRes = await fetch("http://localhost:4000/api/auth/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin123", role: "admin" })
  });
  const loginData = await loginRes.json();
  console.log("LOGIN:", loginData);

  if (!loginData.data?.token) {
    console.error("No token!");
    return;
  }
  const token = loginData.data.token;

  // Test Orders
  const ordersRes = await fetch("http://localhost:4000/api/admin/orders", {
    headers: { "Authorization": `Bearer ${token}` }
  });
  console.log("ORDERS HTTP:", ordersRes.status);
  const ordersData = await ordersRes.text();
  console.log("ORDERS DATA:", ordersData.substring(0, 150));
  
  // Test Banners
  const bannersRes = await fetch("http://localhost:4000/api/admin/banners", {
    headers: { "Authorization": `Bearer ${token}` }
  });
  console.log("BANNERS HTTP:", bannersRes.status);
  const bannersData = await bannersRes.text();
  console.log("BANNERS DATA:", bannersData.substring(0, 150));
}

test();
