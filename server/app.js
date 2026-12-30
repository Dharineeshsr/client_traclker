const express = require("express");
const cors = require("cors");
require("dotenv").config({ override: true });

const authRoutes = require("./routes/auth");
const dashboardRoutes = require("./routes/dashboard");
const usersRoutes = require("./routes/users");
const trainingRoutes = require("./routes/training");
const visitsRoutes = require("./routes/visits");
const clientsRoutes = require("./routes/clients");
const studentsRoutes = require("./routes/students");
const notificationsRoutes = require("./routes/notifications");
const navigatorRoutes = require("./routes/navigator");
const calendarRoutes = require("./routes/calendar");
const callLogsRoutes = require("./routes/callLogs");
const rewardsRoutes = require("./routes/rewards");
const { errorHandler } = require("./middleware/errorHandler");
const { requireAuth } = require("./middleware/auth");
const { triggerTableSync, syncAllTables } = require("./utils/googleSheetsSync");

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://localhost:3000,http://localhost:5000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (e.g. same-origin, curl, server-side)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);
app.use(express.json({ limit: "25mb" }));
app.use("/uploads", express.static(require("path").join(__dirname, "..", "uploads")));

app.use("/api", authRoutes);

// Enforce authentication on all remaining /api routes
const PUBLIC_API_PATHS = new Set([
  "/health",
  "/auth/google-config",
  "/auth/google",
  "/auth/login",
]);
app.use("/api", (req, res, next) => {
  if (PUBLIC_API_PATHS.has(req.path)) {
    return next();
  }
  return requireAuth(req, res, next);
});

// Automatically sync data to Google Sheets on successful write operations
const ROUTE_SYNC_MAP = [
  { prefix: "/clients", tabName: "Clients", sql: "SELECT * FROM clients ORDER BY id DESC" },
  { prefix: "/visits", tabName: "Inbound Visits", sql: "SELECT * FROM inbound_visits ORDER BY id DESC" },
  { prefix: "/visits", tabName: "Outbound Visits", sql: "SELECT * FROM outbound_visits ORDER BY id DESC" },
  { prefix: "/visits", tabName: "Visit ID", sql: "SELECT * FROM visit_id ORDER BY id DESC" },
  { prefix: "/visits", tabName: "Visit Drive Items", sql: "SELECT * FROM visit_drive_items ORDER BY id DESC" },
  { prefix: "/rewards", tabName: "Redemption", sql: "SELECT * FROM redemption ORDER BY id DESC" },
  { prefix: "/calendar", tabName: "Calendar", sql: "SELECT * FROM calendar_events ORDER BY id DESC" },
  { prefix: "/call-logs", tabName: "Call Logs", sql: "SELECT * FROM call_logs ORDER BY id DESC" },
  { prefix: "/users", tabName: "Users", sql: "SELECT id, name, email, role, created_at FROM users ORDER BY id DESC" },
  { prefix: "/users", tabName: "Role Permissions", sql: "SELECT * FROM role_permissions ORDER BY role" },
  { prefix: "/reports", tabName: "acg_entry", sql: "SELECT * FROM acg_entry ORDER BY id DESC" },
  { prefix: "/reports", tabName: "acg_details", sql: "SELECT * FROM acg_details ORDER BY id DESC" },
  { prefix: "/grievances", tabName: "Grievance Resolutions", sql: "SELECT * FROM grievance_resolutions ORDER BY id DESC" },
  { prefix: "/notifications", tabName: "Notifications", sql: "SELECT * FROM notifications ORDER BY id DESC" },
  { prefix: "/navigator", tabName: "Easy Navigator Tables", sql: "SELECT * FROM easy_navigator_tables ORDER BY id DESC" },
];

app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        for (const entry of ROUTE_SYNC_MAP) {
          if (req.path.startsWith(entry.prefix)) {
            triggerTableSync(entry.tabName, entry.sql);
          }
        }
      }
    });
  }
  next();
});

app.post("/api/sync-sheets", async (req, res, next) => {
  try {
    const result = await syncAllTables();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.use("/api", dashboardRoutes);
app.use("/api", usersRoutes);
app.use("/api", trainingRoutes);
app.use("/api", visitsRoutes);
app.use("/api", clientsRoutes);
app.use("/api", studentsRoutes);
app.use("/api", notificationsRoutes);
app.use("/api", navigatorRoutes);
app.use("/api", calendarRoutes);
app.use("/api", callLogsRoutes);
app.use("/api", rewardsRoutes);

app.use(errorHandler);

module.exports = app;
