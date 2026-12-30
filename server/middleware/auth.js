const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

const DEV_FALLBACK_SECRET = "dev-only-client-tracker-secret-change-in-prod";

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || "").trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production");
  }
  return DEV_FALLBACK_SECRET;
}

function signAuthToken(user) {
  const payload = {
    id: user.id,
    role: user.role,
    email: user.email || "",
    username: user.username || "",
    name: user.name || "",
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password, ...safeUser } = user;
  if (typeof safeUser.clients === "string") {
    safeUser.clients = safeUser.clients
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (!Array.isArray(safeUser.clients)) {
    safeUser.clients = [];
  }
  return safeUser;
}

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ ok: false, error: "Authentication required" });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ ok: false, error: "Authentication token missing" });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const [rows] = await pool.query(
      `SELECT id, role, name, first_name AS firstName, last_name AS lastName, username, email, phone, department, dob, gender, avatar, clients
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [decoded.id]
    );

    if (!rows || rows.length === 0) {
      return res.status(401).json({ ok: false, error: "User account no longer exists" });
    }

    req.user = sanitizeUser(rows[0]);
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ ok: false, error: "Session expired. Please sign in again." });
    }
    return res.status(401).json({ ok: false, error: "Invalid authentication token" });
  }
}

function requireRole(...allowedRoles) {
  const normalized = allowedRoles.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Authentication required" });
    }
    const userRole = String(req.user.role || "").toLowerCase();
    if (!normalized.includes(userRole)) {
      return res.status(403).json({
        ok: false,
        error: "You do not have permission to perform this action",
      });
    }
    next();
  };
}

function requirePermission(pageId, action = "read") {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Authentication required" });
    }
    const userRole = String(req.user.role || "").toLowerCase();
    if (userRole === "admin") {
      return next();
    }

    try {
      const [rows] = await pool.query(
        "SELECT pages FROM role_permissions WHERE LOWER(role) = ? LIMIT 1",
        [userRole]
      );
      if (!rows || rows.length === 0) {
        return res.status(403).json({
          ok: false,
          error: "No permissions configured for your role",
        });
      }

      let pages = rows[0].pages;
      if (typeof pages === "string") {
        try {
          pages = JSON.parse(pages);
        } catch {
          pages = [];
        }
      }
      if (!Array.isArray(pages)) pages = [];

      const key = action === "read" ? pageId : `${pageId}:${action}`;
      const hasCrudMarker = pages.includes("_crud");
      const allowed = hasCrudMarker
        ? pages.includes(key)
        : pages.includes(pageId) || pages.includes(key);

      if (!allowed) {
        return res.status(403).json({
          ok: false,
          error: `Permission denied (${pageId}:${action})`,
        });
      }
      next();
    } catch (err) {
      return res.status(500).json({ ok: false, error: "Permission check failed" });
    }
  };
}

module.exports = {
  signAuthToken,
  sanitizeUser,
  requireAuth,
  requireRole,
  requirePermission,
};
