# Client Tracker (Full-Stack)

A full-stack web application for **Admin** and **Faculty** to track daily client activities, calendar completion, training details, and grievances with dual persistence: **MySQL Database** and automated sync to **Google Sheets**.

---

## Tech Stack

- **Frontend**: React 19 + Vite (located in [`client/`](client/))
- **Backend**: Node.js + Express REST API ([`server.js`](server.js))
- **Database**: MySQL (schema in [`schema.sql`](schema.sql))
- **Spreadsheet Sync**: Google Sheets via Google Apps Script ([`google-apps-script.gs`](google-apps-script.gs))

---

## Project Structure

```
TRIAL/
├── client/                 # React Frontend (Vite)
│   ├── src/
│   │   ├── components/     # Dashboards, Checklists, Tables, Admin tools
│   │   ├── services/api.js # API Client calling Node.js backend
│   │   └── App.jsx         # Main App Shell & State
│   └── package.json
├── server.js               # Node.js Express API & Sheet Sync
├── schema.sql              # MySQL Workbench table schemas & seed data
├── google-apps-script.gs   # Google Apps Script code for Google Sheets sync
├── .env                    # Database & Google Sheet configuration
└── package.json            # Root scripts & orchestration
```

---

## Setup & Running

### 1. Database Setup (MySQL Workbench)
1. Open MySQL Workbench and connect to your local MySQL instance.
2. Open [`schema.sql`](schema.sql) and execute the script to create the `client_tracker` database, tables, and seed users.
3. Verify your connection settings in [`.env`](.env) (DB_USER, DB_PASSWORD, DB_NAME, DB_PORT).

### 2. Google Sheets Setup (Optional for Sheet Sync)
1. In your Google Sheet, open **Extensions → Apps Script**.
2. Paste the code from [`google-apps-script.gs`](google-apps-script.gs) into `Code.gs`.
3. Click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`).
4. Copy the deployment URL into `GOOGLE_SCRIPT_URL` inside [`.env`](.env).

### 3. Run the App

From the root project folder:

```powershell
# Run both Frontend & Backend simultaneously:
npm run dev
```

Alternatively, run in separate terminals:
- **Backend only**: `npm run server` (runs at `http://localhost:5000`)
- **Frontend only**: `npm run client` (runs Vite at `http://localhost:3000`)

Open **`http://localhost:3000`** in your browser.

---

## Default Login Credentials

| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` |
| **Faculty** | `priya` | `pass123` |
| **Faculty** | `arjun` | `pass123` |
