const { pool } = require("../config/db");
const {
  DRIVE_META_SELECT,
  ensureDefaultClientFolders,
  syncToGoogleSheet,
  safeJsonParse,
  countMarkedStudents,
  createNotification,
} = require("../utils/helpers");

// 3B. BULK IMPORT USERS (Excel / CSV)







async function postUsers(req, res) {
  const { id, role, name, firstName, lastName, username, email, phone, password, department, dob, gender, avatar, clients } = req.body;
  const fName = (firstName || "").trim();
  const lName = (lastName || "").trim();
  const fullName = (name || `${fName} ${lName}`).trim();
  const uName = (username || "").trim();
  const uEmail = (email || "").trim().toLowerCase();
  const uPhone = (phone || "").trim();
  const uPass = (password || "").trim();
  const uDept = (department || "").trim();
  const uDob = (dob || "").trim();
  const uGender = (gender || "").trim();
  const uAvatar = avatar || null;

  if (!fullName || !uName || !uPass) {
    return res.status(400).json({ ok: false, error: "Name, username and password are required" });
  }
  const userId = id || `u-${Date.now()}`;
  const clientsArr = Array.isArray(clients) ? clients : (clients || "").split(",").map((s) => s.trim()).filter(Boolean);
  const clientsStr = clientsArr.join(", ");

  try {
    await pool.query(
      `INSERT INTO users (id, role, name, first_name, last_name, username, email, phone, password, department, dob, gender, avatar, clients)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         role = VALUES(role),
         name = VALUES(name),
         first_name = VALUES(first_name),
         last_name = VALUES(last_name),
         username = VALUES(username),
         email = VALUES(email),
         phone = VALUES(phone),
         password = VALUES(password),
         department = VALUES(department),
         dob = VALUES(dob),
         gender = VALUES(gender),
         avatar = VALUES(avatar),
         clients = VALUES(clients)`,
      [userId, role || "faculty", fullName, fName, lName, uName, uEmail, uPhone, uPass, uDept || "General", uDob, uGender, uAvatar, clientsStr]
    );

    // Dual Sync: Create faculty in Google Sheet
    syncToGoogleSheet({
      action: "createFaculty",
      faculty: {
        id: userId,
        role: role || "faculty",
        name: fullName,
        firstName: fName,
        lastName: lName,
        username: uName,
        email: uEmail,
        password: uPass,
        department: uDept || "General",
        dob: uDob,
        gender: uGender,
        clients: clientsArr
      }
    });

    res.json({ ok: true, userId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postUsersBulk(req, res) {
  const { users } = req.body;
  if (!Array.isArray(users) || users.length === 0) {
    return res.status(400).json({ ok: false, error: "users array is required" });
  }

  try {
    const [existingRows] = await pool.query("SELECT id, username FROM users");
    const idByUsername = new Map();
    (existingRows || []).forEach((r) => {
      if (r.username) idByUsername.set(r.username.trim().toLowerCase(), r.id);
    });

    let count = 0;
    let skipped = 0;

    for (let i = 0; i < users.length; i++) {
      const u = users[i] || {};
      const fName = String(u.firstName || "").trim();
      const lName = String(u.lastName || "").trim();
      const fullName = String(u.name || `${fName} ${lName}`).trim();
      const uName = String(u.username || "").trim();
      const uPass = String(u.password || "").trim();

      if (!fullName || !uName || !uPass) {
        skipped++;
        continue;
      }

      const rawRole = String(u.role || "coordinator").trim().toLowerCase();
      const validRole = ["admin", "coordinator", "trainer", "ao", "faculty"].includes(rawRole)
        ? (rawRole === "faculty" ? "coordinator" : rawRole)
        : "coordinator";

      const existingId = idByUsername.get(uName.toLowerCase());
      const userId = u.id || existingId || `u-${validRole}-${Date.now()}-${i}`;
      idByUsername.set(uName.toLowerCase(), userId);

      const uEmail = String(u.email || "").trim().toLowerCase();
      const uPhone = String(u.phone || "").trim();
      const uDept = String(u.department || "General").trim();
      const uDob = String(u.dob || "").trim();
      const uGender = String(u.gender || "").trim();
      const clientsArr = Array.isArray(u.clients)
        ? u.clients
        : String(u.clients || "").split(",").map((s) => s.trim()).filter(Boolean);
      const clientsStr = clientsArr.join(", ");

      await pool.query(
        `INSERT INTO users (id, role, name, first_name, last_name, username, email, phone, password, department, dob, gender, clients)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           role = VALUES(role),
           name = VALUES(name),
           first_name = VALUES(first_name),
           last_name = VALUES(last_name),
           username = VALUES(username),
           email = VALUES(email),
           phone = VALUES(phone),
           password = VALUES(password),
           department = VALUES(department),
           dob = VALUES(dob),
           gender = VALUES(gender),
           clients = VALUES(clients)`,
        [userId, validRole, fullName, fName, lName, uName, uEmail, uPhone, uPass, uDept, uDob, uGender, clientsStr]
      );
      count++;
    }

    res.json({ ok: true, count, skipped });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function deleteUsersId(req, res) {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM users WHERE id = ?", [id]);
    // Dual Sync: Delete from Google Sheet
    syncToGoogleSheet({ action: "deleteFaculty", facultyId: id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function getRolePermissions(req, res) {
  try {
    const [rows] = await pool.query("SELECT role, pages FROM role_permissions");
    const rolePermissions = {};
    (rows || []).forEach((rp) => {
      try {
        rolePermissions[rp.role] = typeof rp.pages === 'string' ? JSON.parse(rp.pages) : rp.pages;
      } catch (e) {
        rolePermissions[rp.role] = [];
      }
    });
    res.json({ ok: true, permissions: rolePermissions });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

async function postRolePermissions(req, res) {
  const { role, pages } = req.body;
  if (!role || !Array.isArray(pages)) {
    return res.status(400).json({ ok: false, error: "role and pages array required" });
  }
  try {
    await pool.query(
      `INSERT INTO role_permissions (role, pages) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE pages = VALUES(pages)`,
      [role.trim().toLowerCase(), JSON.stringify(pages)]
    );
    res.json({ ok: true, role, pages });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

module.exports = {
  postUsers,
  postUsersBulk,
  deleteUsersId,
  getRolePermissions,
  postRolePermissions,
};
