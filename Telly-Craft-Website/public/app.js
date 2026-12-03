const $ = (s) => document.querySelector(s);

$("#copyIp").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText("Coming Soon"); $("#copyIp").textContent = "کپی شد!"; }
  catch { $("#copyIp").textContent = "آدرس: Coming Soon"; }
});

$("#supportForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const result = $("#supportResult");
  result.textContent = "در حال ارسال...";
  const data = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "ارسال پیام ناموفق بود.");
    result.textContent = body.message || "پیام ثبت شد.";
    form.reset();
  } catch (error) { result.textContent = error.message; }
});

async function loadMessages() {
  const response = await fetch("/api/admin/messages");
  if (response.status === 401) { $("#adminPanel").hidden = true; $("#loginForm").hidden = false; return; }
  const messages = await response.json();
  $("#messagesList").innerHTML = "";
  if (!messages.length) { $("#messagesList").textContent = "هنوز پیامی ثبت نشده است."; return; }
  for (const msg of messages) {
    const card = document.createElement("article");
    card.className = "message-card";
    const title = document.createElement("strong"); title.textContent = `${msg.name} — ${msg.email}`;
    const date = document.createElement("small"); date.textContent = new Date(msg.date).toLocaleString("fa-IR");
    const content = document.createElement("p"); content.textContent = msg.message;
    const del = document.createElement("button"); del.className = "delete-btn"; del.textContent = "حذف پیام";
    del.addEventListener("click", async () => { await fetch(`/api/admin/messages/${encodeURIComponent(msg.id)}`, { method: "DELETE" }); loadMessages(); });
    card.append(title, document.createElement("br"), date, content, del);
    $("#messagesList").append(card);
  }
}
$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const result = $("#loginResult"); result.textContent = "در حال ورود...";
  const data = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "ورود ناموفق بود.");
    result.textContent = "";
    form.hidden = true; $("#adminPanel").hidden = false; loadMessages();
  } catch (error) { result.textContent = error.message; }
});
$("#logoutBtn").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  $("#adminPanel").hidden = true; $("#loginForm").hidden = false; $("#loginForm").reset();
});
fetch("/api/session").then(r => r.json()).then(data => {
  if (data.isAdmin) { $("#loginForm").hidden = true; $("#adminPanel").hidden = false; loadMessages(); }
}).catch(() => {});
