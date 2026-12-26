# MindCoZ frontend

React + Vite frontend for the Django API in `../backend`.

## Run locally

Start Django from the backend project directory:

```powershell
Set-Location backend\MindCoZ_BackEnd2
python manage.py migrate
python manage.py runserver
```

In another terminal, start the frontend from `frontend/`:

```powershell
npm install
npm run dev
```

Vite proxies `/api` to `http://127.0.0.1:8000`, keeping session cookies and CSRF
requests same-origin in development. Django trusts the default local Vite
origins in development only; production deployments can set
`DJANGO_CSRF_TRUSTED_ORIGINS` to a comma-separated list of trusted origins.
The optional `VITE_API_BASE_URL` setting changes the API prefix; cross-origin
deployments must separately configure credentials, CSRF trusted origins, and
CORS on the backend.

## Backend-connected modules

- Login, chat, and private chat history use Django sessions and CSRF.
- Mood Tracking provides local, page-session check-ins and a weekly chart; check-ins are not persisted.
- Emotional Insights shows clearly labeled illustrative sample charts, not personal data.
- Profile reads account/device details and can request deletion of stored
  personal data.
- Dual Sensor and Sensor Activity read stored sensor history.
- ESP32-CAM displays the latest saved expression label; it does not perform
  facial-expression inference.

Students can create accounts from the Register page; administrators can also
provision accounts through Django admin. Hardware readings are stored telemetry
and are not presented as physically verified.

## Verify

```powershell
npm run build
npm run lint
```
