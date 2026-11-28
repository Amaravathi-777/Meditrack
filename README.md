# MediTrack

MediTrack is organized as one project folder with a separate frontend and backend.

## Project structure

```text
meditrack/
├── frontend/       React + Vite app
├── backend/        Node.js API
├── package.json    Root development commands
└── README.md
```

## Open in VS Code

Open the `meditrack` folder itself in VS Code. The `frontend` and `backend` folders will both appear in the Explorer panel.

## Run the app

Open the `meditrack` root folder in VS Code. In the first terminal, install the project packages once:

```powershell
npm.cmd install
```

Then open two terminals in VS Code, both in the `meditrack` root folder.

Terminal 1, start the frontend:

```powershell
npm.cmd run dev
```

Open the localhost URL printed in the terminal.

Terminal 2, start the API:

```powershell
npm.cmd run api
```

The API has these routes:

- `http://localhost:3000/api/health`
- `http://localhost:3000/api/medicines`
- `http://localhost:3000/api/inventory`

Use **Save updates** in the pharmacy dashboard to save pharmacy prices, stock, batches, and stock movements through the API. The backend stores those records in your local MongoDB Community Server, in the `meditrack` database. On first startup, it imports the starter records from `backend/data/inventory.json` if the database is empty.

## Deployment preparation

The frontend API address and backend CORS origin are configurable for hosting:

- `frontend/.env.example` shows the `VITE_API_URL` needed at frontend build time.
- `backend/.env.example` shows the `MONGODB_URI`, `FRONTEND_ORIGINS`, and `PORT` settings for a hosted API.

For a no-cost demonstration, the app can be hosted as a Render Static Site, the API as a Render Free Web Service, and data in a MongoDB Atlas Free cluster. Free hosting can sleep when idle, so the first visit may be slow.

## Administrator setup

Copy `backend/.env.example` to `backend/.env`, replace `ADMIN_PASSWORD` with a unique strong password, and keep that file private. The default administrator email is `amaravathi0707@gmail.com`; set `ADMIN_EMAIL` only if you want to change it. Node loads `backend/.env` when starting the API. For hosting, set these values in the backend service's environment settings instead. Admin sessions expire after eight hours and are lost when the API restarts.

The login form's **Forgot password?** link works for patient and pharmacist accounts. During local development, with a localhost frontend, the app shows a one-time reset link directly so email setup is not required. To deliver reset links by email, configure `RESEND_API_KEY`, `RESET_EMAIL_FROM` using a sender verified with Resend, and `APP_URL` to the frontend address. Reset links expire after 30 minutes and work once. The administrator password is managed through `ADMIN_PASSWORD` and cannot be reset from the login form.

Sign in through the app with the admin email and configured password to review pending pharmacist registrations and recent app activity, including registrations, pharmacy decisions, inventory updates, and patient feedback. Pharmacists can sign in after their pharmacy is approved.
