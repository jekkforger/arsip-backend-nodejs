import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "./db.js";

const app = express();
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());

app.get("/", (req, res) => res.send("Backend aktif ✅"));
app.get("/favicon.ico", (req, res) => res.status(204).end());
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// ===== helpers =====
function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function authRequired(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Unauthorized" });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

function requireRole(roles) {
  return (req, res, next) => {
    if (!req.user?.role) return res.status(401).json({ message: "Unauthorized" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: "Forbidden" });
    next();
  };
}

// ===== seed dummy users =====
app.post("/api/seed", async (req, res) => {
  try {
    const defaultPass = "123456";
    const hash = await bcrypt.hash(defaultPass, 10);

    const users = [
      { nama: "Admin Sistem", nip: "1990000000000001", username: "admin", email: "admin@bapenda.go.id", role: "admin" },
      { nama: "Kaban Bapenda", nip: "1988000000000001", username: "kaban", email: "kaban@bapenda.go.id", role: "kaban" },
      { nama: "Pegawai Bapenda", nip: "1995000000000001", username: "pegawai", email: "pegawai@bapenda.go.id", role: "pegawai" },
      { nama: "Scanner Vendor", nip: null, username: "scanner", email: "scanner@vendor.com", role: "scanner" },
    ];

    for (const u of users) {
      await pool.query(
        `INSERT INTO users (nama, nip, username, email, password, role)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (username) DO NOTHING`,
        [u.nama, u.nip, u.username, u.email, hash, u.role]
      );
    }

    res.json({
      ok: true,
      message: "Seed selesai. Password semua akun: 123456",
      accounts: users.map((u) => ({ username: u.username, role: u.role })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Seed error" });
  }
});

// ===== login =====
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ message: "Username & password wajib" });
    }

    const r = await pool.query(
      "SELECT id, nama, nip, username, email, password, role, is_active FROM users WHERE username=$1 LIMIT 1",
      [username]
    );
    const user = r.rows[0];

    if (!user || user.is_active === false) {
      return res.status(401).json({ message: "Username / password salah" });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: "Username / password salah" });

    const token = signToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        nama: user.nama,
        nip: user.nip,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Login error" });
  }
});

// ===== contoh protected =====
app.get("/api/admin/only", authRequired, requireRole(["admin"]), (req, res) => {
  res.json({ ok: true, msg: "Admin access OK" });
});

const PORT = Number(process.env.PORT || 4000);
app.listen(PORT, () => console.log(`🚀 Backend running http://localhost:${PORT}`));
