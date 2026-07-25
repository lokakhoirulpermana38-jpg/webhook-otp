// server.js
// Webhook OTP -> Dashboard real-time (pakai Server-Sent Events, tanpa dependensi tambahan selain express)

const express = require("express");
const crypto = require("crypto");
const path = require("path");

const app = express();

// Ambil secret dari environment variable. Isi ini persis sama dengan
// "WEBHOOK SECRET" yang tercantum di halaman pengaturan Webhook OTP kamu.
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "";
const PORT = process.env.PORT || 3000;

// Simpan body mentah (raw) supaya verifikasi signature HMAC akurat
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

// ---- Penyimpanan sementara di memori ----
const MAX_HISTORY = 50;
let history = [];
let clients = []; // koneksi SSE yang aktif (browser dashboard)

function broadcast(event) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  clients.forEach((res) => res.write(payload));
}

// ---- Verifikasi signature webhook ----
// Banyak provider mengirim header seperti X-Signature / X-Webhook-Signature
// berisi HMAC-SHA256(rawBody, secret). Sesuaikan nama header & algoritma
// dengan dokumentasi provider kamu kalau berbeda.
function verifySignature(req) {
  if (!WEBHOOK_SECRET) return true; // kalau secret belum diisi, lewati verifikasi

  const signature =
    req.headers["x-banana-signature"] ||
    req.headers["x-signature"] ||
    req.headers["x-webhook-signature"] ||
    req.headers["x-hub-signature-256"];

  if (!signature) return false;

  const expected = crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(req.rawBody || Buffer.from(""))
    .digest("hex");

  const clean = signature.replace(/^sha256=/, "");

  try {
    return crypto.timingSafeEqual(Buffer.from(clean), Buffer.from(expected));
  } catch {
    return false; // panjang beda dsb
  }
}

// ---- Endpoint webhook: ini yang didaftarkan sebagai WEBHOOK URL ----
app.post("/otp-masuk", (req, res) => {
  if (!verifySignature(req)) {
    return res.status(401).json({ ok: false, error: "signature tidak valid" });
  }

  const data = req.body || {};
  const event = {
    id: crypto.randomUUID(),
    receivedAt: new Date().toISOString(),
    phone: data.phone_number || data.phone || data.msisdn || data.to || "-",
    otp: data.otp_code || data.otp || data.code || "-",
    message: data.full_sms || data.message || data.sms || data.text || "",
    raw: data,
  };

  history.unshift(event);
  history = history.slice(0, MAX_HISTORY);
  broadcast(event);

  console.log("[OTP masuk]", event.phone, event.otp);
  res.status(200).json({ ok: true });
});

// ---- SSE stream untuk dashboard ----
app.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  clients.push(res);
  req.on("close", () => {
    clients = clients.filter((c) => c !== res);
  });
});

// Riwayat awal saat dashboard dibuka
app.get("/history", (req, res) => {
  res.json(history);
});

// Endpoint cek sehat, juga cocok dipakai tombol "Tes Webhook"
app.get("/health", (req, res) => {
  res.json({ ok: true, secretConfigured: Boolean(WEBHOOK_SECRET) });
});

app.use(express.static(path.join(__dirname, "public")));

app.listen(PORT, () => {
  console.log(`Webhook OTP jalan di http://localhost:${PORT}`);
  console.log(`Daftarkan WEBHOOK URL: http://<domain-kamu>/otp-masuk`);
  if (!WEBHOOK_SECRET) {
    console.log(
      "PERINGATAN: WEBHOOK_SECRET belum diset, signature tidak diverifikasi."
    );
  }
});
