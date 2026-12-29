const { pool, dbInitPromise } = require("../config/db");

const getRewards = async (req, res, next) => {
  try {
    await dbInitPromise;
    const [rows] = await pool.query(
      "SELECT client_name, year, ip1_redemption_date, ip2_redemption_date, ip1_redeemed, ip2_redeemed, remarks, updated_at FROM client_rewards ORDER BY client_name ASC, year ASC"
    );
    res.json({ rewards: rows });
  } catch (err) {
    next(err);
  }
};

const upsertReward = async (req, res, next) => {
  try {
    await dbInitPromise;
    const { client_name, year, ip1_redemption_date, ip2_redemption_date, ip1_redeemed, ip2_redeemed } = req.body;

    const cleanName = typeof client_name === "string" ? client_name.trim() : "";
    const yr = Number(year);

    if (!cleanName) {
      return res.status(400).json({ error: "client_name is required" });
    }
    if (![1, 2, 3, 4].includes(yr)) {
      return res.status(400).json({ error: "year must be 1, 2, 3, or 4" });
    }

    const ip1 = ip1_redemption_date ? String(ip1_redemption_date).trim() : null;
    const ip2 = ip2_redemption_date ? String(ip2_redemption_date).trim() : null;
    const r1 = ip1_redeemed ? 1 : 0;
    const r2 = ip2_redeemed ? 1 : 0;

    await pool.query(
      `INSERT INTO client_rewards (client_name, year, ip1_redemption_date, ip2_redemption_date, ip1_redeemed, ip2_redeemed)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         ip1_redemption_date = VALUES(ip1_redemption_date),
         ip2_redemption_date = VALUES(ip2_redemption_date),
         ip1_redeemed = VALUES(ip1_redeemed),
         ip2_redeemed = VALUES(ip2_redeemed)`,
      [cleanName, yr, ip1 || null, ip2 || null, r1, r2]
    );

    res.json({
      success: true,
      reward: {
        client_name: cleanName,
        year: yr,
        ip1_redemption_date: ip1 || null,
        ip2_redemption_date: ip2 || null,
        ip1_redeemed: Boolean(r1),
        ip2_redeemed: Boolean(r2)
      }
    });
  } catch (err) {
    next(err);
  }
};

const upsertRewardRemarks = async (req, res, next) => {
  try {
    await dbInitPromise;
    const { client_name, remarks } = req.body;
    const cleanName = typeof client_name === "string" ? client_name.trim() : "";

    if (!cleanName) {
      return res.status(400).json({ error: "client_name is required" });
    }

    const cleanRemarks = typeof remarks === "string" ? remarks.trim() : "";

    await pool.query(
      `INSERT INTO client_rewards (client_name, year, remarks)
       VALUES (?, 1, ?)
       ON DUPLICATE KEY UPDATE
         remarks = VALUES(remarks)`,
      [cleanName, cleanRemarks]
    );

    res.json({
      success: true,
      client_name: cleanName,
      remarks: cleanRemarks
    });
  } catch (err) {
    next(err);
  }
};

const clearAllRewardDates = async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE client_rewards SET ip1_redemption_date = NULL, ip2_redemption_date = NULL"
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getRewards,
  upsertReward,
  upsertRewardRemarks,
  clearAllRewardDates
};
