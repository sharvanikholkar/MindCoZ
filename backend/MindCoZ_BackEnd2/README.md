# MindCoZ

MindCoZ is a React student-support interface backed by one Django API and SQLite database. Gemini is called only from Django; chat and history are private to the authenticated student session.

## Project Layout

```text
frontend/   React + Vite UI
backend/    Django project, API app, SQLite database, and backend docs
backups/    Phase snapshots of the original and consolidated projects
```

## Setup

1. From the workspace root, create an isolated Python environment and install backend dependencies:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
   Copy-Item backend\.env.example backend\.env
   ```

2. Edit `backend/.env`. Set a unique `DJANGO_SECRET_KEY`; set `GEMINI_API_KEY` from Google AI Studio to enable live replies. Leave the example key unchanged to use the explicit fallback. Set `MINDCOZ_SENSOR_API_TOKEN` only when configuring device ingestion.

3. Start Django and initialize the database:

   ```powershell
   Set-Location backend
   ..\.venv\Scripts\python.exe manage.py migrate
   ..\.venv\Scripts\python.exe manage.py createsuperuser
   ..\.venv\Scripts\python.exe manage.py runserver 8000
   ```

   Students can register from the frontend. Administrators can also create or
   manage accounts at `http://127.0.0.1:8000/admin/`.

4. In a second terminal, start React:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

   Open `http://127.0.0.1:5173`. Vite proxies `/api` to Django, so browser API calls remain same-origin and need no CORS configuration.

## Verification

```powershell
..\.venv\Scripts\python.exe backend\manage.py test
Set-Location frontend
npm run build
npm run lint
```

The Django API contract is in `backend/API_CONTRACT.md`; safety and data handling are in `backend/SECURITY.md`. Chat is limited to 2,000 characters, each conversation loads its most recent 100 persisted messages, and Gemini context is limited to 6,000 characters. Browser-supported speech recognition and speech synthesis power optional voice input and spoken replies; voice tone analysis, camera emotion analysis, and robot control are not implemented. Sensor readings always state `hardware_verified: false`.
