const { pool, dbConfig, useTiDB } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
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
    res.json({
      ok: true,
      user: {
        ...matched,
        avatar: matched.avatar || tokenInfo.picture || null,
        clients: (matched.clients || "").split(",").map((s) => s.trim()).filter(Boolean)
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: "Google verification failed: " + err.message });
  }
}

module.exports = {
  getHealth,
  getAuthGoogleConfig,
  postAuthGoogle,
};
