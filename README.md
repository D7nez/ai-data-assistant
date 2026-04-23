# AI Data Assistant

تحويل الأسئلة بالعربي أو الإنجليزي إلى SQL وتنفيذها على قاعدة بيانات PostgreSQL — مدعوم بـ Groq (llama-3.3-70b-versatile).

---

## المتطلبات

- Node.js 18+
- Docker Desktop (لتشغيل PostgreSQL)

---

## التشغيل السريع

### الخطوة 1 — تشغيل قاعدة البيانات عبر Docker

افتح CMD وشغّل:

```bash
docker run --name ai_db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=ai_data_assistant -p 5432:5432 -d postgres
```

انتظر 5 ثواني ثم أضف البيانات التجريبية:

```bash
docker exec -i ai_db psql -U postgres -d ai_data_assistant < database/seed.sql
```

---

### الخطوة 2 — تشغيل الـ Backend

```bash
cd backend
npm install
npm run start:dev
```

API يعمل على: http://localhost:3001/api

---

### الخطوة 3 — تشغيل الـ Frontend

افتح CMD جديد:

```bash
cd frontend
npm install
npm run dev
```

الواجهة تعمل على: http://localhost:3000

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/query | إرسال سؤال بالعربي أو الإنجليزي |
| GET | /api/audit | سجل جميع الاستعلامات |
| GET | /api/health | فحص حالة الخادم |

### مثال على الاستخدام

```bash
curl -X POST http://localhost:3001/api/query \
  -H "Content-Type: application/json" \
  -d '{"query": "Total revenue from Riyadh users in 2025"}'
```

---

## الأمان — Hex-Analytica

طبقة أمان مدمجة تمنع أي عملية تعديل على قاعدة البيانات:
- يسمح فقط بـ SELECT
- يحجب: INSERT, UPDATE, DELETE, DROP, CREATE, ALTER
- يحجب SQL injection

---

## Stack

- **Backend**: NestJS + TypeORM + PostgreSQL
- **AI**: Groq API (llama-3.3-70b-versatile)
- **Frontend**: React + Vite + TypeScript
- **Security**: Hex-Analytica (custom guard)
