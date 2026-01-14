import dotenv from "dotenv";
dotenv.config(); // ✅ harus di sini biar env kebaca sebelum Pool dibuat

import pg from "pg";
const { Pool } = pg;

const pass = process.env.DB_PASS;

if (typeof pass !== "string" || pass.length === 0) {
  throw new Error("DB_PASS belum kebaca / kosong. Cek file .env kamu.");
}

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: pass, // ✅ sudah pasti string
});

pool.on("connect", () => console.log("✅ PostgreSQL connected"));
