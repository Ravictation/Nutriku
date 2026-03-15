# Meal Tracker Chatbot

Web app pelacak makanan dengan AI (Gemini) sebagai asisten nutrisi pribadi. Chat dalam bahasa Indonesia yang santai dan friendly.

## Fitur

- **Chat dengan AI** - Tanya tentang makanan, nutrisi, atau catat makanan
- **Quick Add** - Cepat catat makanan tanpa perlu chat
- **Target Kalori** - Pilih goal bulking atau diet
- **Tracking Harian** - Lihat progress kalori hari ini
- **Riwayat Chat** - Tidak hilang saat refresh (localStorage)
- **Data Tersimpan** - Profile dan meals tersimpan di SQLite

## Tech Stack

- Backend: Express.js + sql.js (SQLite)
- AI: Gemini 2.5 Flash (@google/genai)
- Frontend: Vanilla HTML/CSS/JS

## Setup

```bash
# Install dependencies
npm install

# Buat file .env
cp .env.example .env
# Edit .env dan isi GEMINI_API_KEY

# Run server
node server.js
```

Buka `http://localhost:3000`

## Cara Pakai

1. **First Chat** - AI akan bertanya nama, goal (bulking/diet), dan target kalori harian
2. **Catat Makanan** - Ketik "sarapan: nasi goreng 500 kal" atau gunakan Quick Add
3. **Lihat Stats** - Target dan calories remaining muncul di header
4. **Chat Lanjutan** - Tanya apa saja tentang nutrisi atau makanan

## API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/profile` | Ambil data user |
| POST | `/api/profile` | Buat/update profile |
| GET | `/api/meals` | Ambil semua meals (optional: ?date=2026-03-15) |
| POST | `/api/meals` | Tambah meal |
| GET | `/api/stats?date=YYYY-MM-DD` | Stats harian |
| POST | `/api/chat` | Chat dengan Gemini AI |

## Struktur File

```
.
├── server.js          # Express server + API
├── database.js        # SQLite wrapper (sql.js)
├── public/
│   ├── index.html     # Main HTML
│   ├── styles.css     # Styling
│   └── app.js         # Frontend JS
├── .env.example       # Environment template
└── meal_tracker.db    # SQLite database (auto-created)
```