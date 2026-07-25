# Webhook OTP — Dashboard Real-time

Server kecil untuk menerima OTP dari layanan gateway kamu lewat webhook,
lalu menampilkannya langsung di dashboard (real-time, tanpa refresh).

## Isi folder

```
webhook-otp/
├── server.js        # server Express + endpoint webhook + stream real-time
├── package.json
└── public/
    └── index.html    # halaman dashboard
```

## 1. Jalankan di komputer/server sendiri

```bash
cd webhook-otp
npm install
WEBHOOK_SECRET="isi-sama-persis-dengan-webhook-secret-di-app" node server.js
```

Lalu buka `http://localhost:3000` untuk lihat dashboard.

## 2. Endpoint yang dipakai

- **Webhook URL** (isi ini di kolom "WEBHOOK URL" pada aplikasi kamu):
  `https://domain-server-kamu.com/otp-masuk`
- **Dashboard**: `https://domain-server-kamu.com/`
- **Health check** (bisa dipakai tombol "Tes Webhook"):
  `https://domain-server-kamu.com/health`

## 3. Verifikasi signature

Server membaca `WEBHOOK_SECRET` dari environment variable, lalu memverifikasi
header `X-Signature` / `X-Webhook-Signature` / `X-Hub-Signature-256` berisi
HMAC-SHA256 dari body request. **Cek dokumentasi provider kamu** (link
"dokumentasi" di app) untuk memastikan nama header dan algoritma persis sama —
kalau berbeda, tinggal sesuaikan fungsi `verifySignature()` di `server.js`.

Kalau `WEBHOOK_SECRET` tidak diisi, verifikasi otomatis dilewati (mode
development saja, jangan dipakai di production).

## 4. Format data yang diterima

Server membaca field umum seperti `phone`/`msisdn`/`to`, `otp`/`code`, dan
`message`/`sms`/`text` dari body JSON. Kalau field di dokumentasi providermu
namanya beda, sesuaikan bagian ini di `server.js`:

```js
const event = {
  phone: data.phone || data.msisdn || data.to || "-",
  otp: data.otp || data.code || data.otp_code || "-",
  message: data.message || data.sms || data.text || "",
  ...
};
```

## 5. Deploy ke server publik (biar webhook URL bisa diakses provider)

Karena dashboard ini pakai koneksi real-time (SSE) yang perlu server tetap
menyala, paling praktis pakai platform yang menjalankan server Node.js terus-
menerus (bukan serverless function biasa). Rekomendasi yang gratis/murah dan
gampang dipakai:

- **Railway** (railway.app) — connect repo GitHub, auto-deploy.
- **Render** (render.com) — pilih "Web Service", set start command `npm start`.
- **Fly.io** — `fly launch` lalu `fly deploy`.

Langkah umum di platform manapun:
1. Push folder ini ke GitHub (atau upload langsung kalau platformnya
   mendukung).
2. Set environment variable `WEBHOOK_SECRET` = secret dari halaman Webhook OTP.
3. Start command: `npm start`.
4. Setelah dapat domain publik (misal `https://xxxx.up.railway.app`), isi
   `https://xxxx.up.railway.app/otp-masuk` ke kolom **WEBHOOK URL**, lalu
   klik **Simpan Webhook**.
5. Buka `https://xxxx.up.railway.app/` untuk lihat dashboard-nya.

## Catatan keamanan

- Jangan commit `WEBHOOK_SECRET` ke repo publik — selalu lewat environment
  variable.
- Riwayat OTP saat ini disimpan di memori server (hilang kalau server
  restart) dan hanya menyimpan 50 OTP terakhir. Kalau butuh riwayat permanen,
  tambahkan database (misal SQLite/PostgreSQL) — bisa saya bantu tambahkan
  kalau perlu.
