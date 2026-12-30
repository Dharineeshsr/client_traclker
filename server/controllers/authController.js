const { pool, dbConfig, useTiDB } = require("../config/db");
const { signAuthToken, sanitizeUser } = require("../middleware/auth");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");

// Google Sign-In public Client ID config

// Verify Google ID Token via Google's tokeninfo endpoint and match against registered TiDB/MySQL users



async function getHealth(req, res) {
  try {
    const [rows] = await pool.query("SELECT 1 AS alive");
    res.json({
      ok: true,
      database: "connected",
      mode: useTiDB ? "TiDB Cloud" : "Local MySQL Workbench",
      host: dbConfig.host,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

function getAuthGoogleConfig(req, res) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "").trim();
  res.json({ ok: true, clientId });
}

async function postAuthGoogle(req, res) {
  const { credential } = req.body || {};
  if (!credential || typeof credential !== "string") {
    return res.status(400).json({ ok: false, error: "Google credential token is required" });
  }

  try {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    const tokenInfo = await verifyRes.json().catch(() => ({}));

    if (!verifyRes.ok || !tokenInfo || !tokenInfo.email) {
      return res.status(401).json({
        ok: false,
        error: "Invalid or expired Google sign-in token. Please try again."
      });
    }

    const emailVerified = tokenInfo.email_verified === true || tokenInfo.email_verified === "true";
    if (!emailVerified) {
      return res.status(401).json({
        ok: false,
        error: "Your Google account email is not verified."
      });
    }

    const expectedClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    if (expectedClientId && tokenInfo.aud !== expectedClientId) {
      return res.status(401).json({
        ok: false,
        error: "Google sign-in token audience mismatch."
      });
    }

    const email = String(tokenInfo.email).trim().toLowerCase();
    const [rows] = await pool.query(
      `SELECT id, role, name, first_name AS firstName, last_name AS lastName, username, email, phone, password, department, dob, gender, avatar, clients
       FROM users
       WHERE LOWER(TRIM(email)) = ?
       LIMIT 1`,
      [email]
    );

    if (!rows || rows.length === 0) {
      return res.status(403).json({
        ok: false,
        error: `No account is registered for "${email}". Ask an Admin to add your email in Manage Users, or sign in with Username & Password.`
      });
    }

    const matched = rows[0];
    const safeUser = sanitizeUser({
      ...matched,
      avatar: matched.avatar || tokenInfo.picture || null,
    });
    const token = signAuthToken(safeUser);
    res.json({
      ok: true,
      token,
      user: safeUser,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Google verification failed: " + err.message });
  }
}

async function postAuthLogin(req, res) {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ ok: false, error: "Username/email and password are required" });
  }

  const term = String(identifier).trim().toLowerCase();
  try {
    const [rows] = await pool.query(
      `SELECT id, role, name, first_name AS firstName, last_name AS lastName, username, email, phone, password, department, dob, gender, avatar, clients
       FROM users
       WHERE LOWER(TRIM(username)) = ? OR LOWER(TRIM(email)) = ?
       LIMIT 1`,
      [term, term]
    );

    if (!rows || rows.length === 0 || rows[0].password !== password) {
      return res.status(401).json({
        ok: false,
        error: "Invalid credentials. Check username/email or password.",
      });
    }

    const safeUser = sanitizeUser(rows[0]);
    const token = signAuthToken(safeUser);
    res.json({
      ok: true,
      token,
      user: safeUser,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Login failed: " + err.message });
  }
}

function getAuthMe(req, res) {
  res.json({ ok: true, user: req.user });
}

module.exports = {
  getHealth,
  getAuthGoogleConfig,
  postAuthGoogle,
  postAuthLogin,
  getAuthMe,
};
