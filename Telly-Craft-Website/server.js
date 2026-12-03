const express = require("express");
const session = require("express-session");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const MESSAGES_FILE = path.join(DATA_DIR, "messages.json");

if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET) {
  console.warn("Set ADMIN_USERNAME, ADMIN_PASSWORD and SESSION_SECRET in your hosting environment.");
}
fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(MESSAGES_FILE)) fs.writeFileSync(MESSAGES_FILE, "[]", "utf8");

app.set("trust proxy", 1);
app.use(express.json({ limit: "20kb" }));
app.use(session({
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 1000 * 60 * 60 * 8 }
}));
app.use(express.static(path.join(__dirname, "public")));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const supportLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

function readMessages() {
  try { return JSON.parse(fs.readFileSync(MESSAGES_FILE, "utf8")); }
  catch { return []; }
}
function writeMessages(messages) {
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), "utf8");
}
function requireAdmin(req, res, next) {
  if (!req.session || !req.session.isAdmin) return res.status(401).json({ error: "ابتدا وارد پنل مدیریت شوید." });
  next();
}

app.post("/api/login", loginLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
    return res.status(503).json({ error: "اطلاعات مدیر روی سرور تنظیم نشده است." });
  }
  if (username !== process.env.ADMIN_USERNAME || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "نام کاربری یا رمز عبور اشتباه است." });
  }
  req.session.isAdmin = true;
  res.json({ ok: true });
});

app.get("/api/session", (req, res) => res.json({ isAdmin: !!(req.session && req.session.isAdmin) }));
app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.post("/api/support", supportLimiter, (req, res) => {
  const { name, email, message } = req.body || {};
  if (![name, email, message].every(v => typeof v === "string" && v.trim())) {
    return res.status(400).json({ error: "لطفاً همه فیلدها را کامل کنید." });
  }
  if (name.length > 80 || email.length > 120 || message.length > 2000) {
    return res.status(400).json({ error: "طول یکی از فیلدها بیش از حد مجاز است." });
  }
  const messages = readMessages();
  messages.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: name.trim(), email: email.trim(), message: message.trim(), date: new Date().toISOString() });
  writeMessages(messages);
  res.json({ ok: true, message: "پیام شما ثبت شد." });
});

app.get("/api/admin/messages", requireAdmin, (req, res) => res.json(readMessages()));
app.delete("/api/admin/messages/:id", requireAdmin, (req, res) => {
  const messages = readMessages();
  const filtered = messages.filter(m => m.id !== req.params.id);
  writeMessages(filtered);
  res.json({ ok: true });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`Telly Craft is running on port ${PORT}`));
