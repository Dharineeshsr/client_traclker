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

const app = express();
app.use(cors());
app.use(express.json({ limit: "25mb" }));

app.use("/api", authRoutes);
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
