import { Router } from "express";
import { pool } from "../db.js";
import { triageInquiry } from "../triage.js";

const router = Router();
const STATUSES = ["New", "Reviewed", "Resolved"];

function serialize(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    category: row.category,
    urgency: row.urgency,
    summary: row.summary,
    suggestedReply: row.suggested_reply,
    status: row.status,
    aiFallback: row.ai_fallback,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

router.post("/", async (req, res, next) => {
  try {
    const { name, email, phone, message } = req.body || {};
    if (![name, email, phone, message].every(v => typeof v === "string" && v.trim())) {
      return res.status(400).json({ error: "Name, email, phone, and message are required." });
    }
    if (name.trim().length > 120 || email.trim().length > 254 || phone.trim().length > 40 || message.trim().length > 10000) {
      return res.status(400).json({ error: "One or more fields exceed the allowed length." });
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) return res.status(400).json({ error: "Please provide a valid email address." });

    const ai = await triageInquiry(message.trim());
    const result = await pool.query(
      `INSERT INTO inquiries (name, email, phone, message, category, urgency, summary, suggested_reply, ai_fallback)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [name.trim(), email.trim(), phone.trim(), message.trim(), ai.category, ai.urgency, ai.summary, ai.suggested_reply, ai.aiFallback]
    );
    return res.status(201).json({ inquiry: serialize(result.rows[0]), aiFallback: ai.aiFallback });
  } catch (error) { next(error); }
});

router.get("/", async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const conditions = [];
    const values = [];
    if (status && STATUSES.includes(status)) {
      values.push(status);
      conditions.push(`status = $${values.length}`);
    }
    if (q && String(q).trim()) {
      values.push(`%${String(q).trim()}%`);
      conditions.push(`(name ILIKE $${values.length} OR email ILIKE $${values.length} OR message ILIKE $${values.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await pool.query(`SELECT * FROM inquiries ${where} ORDER BY created_at DESC`, values);
    res.json({ inquiries: result.rows.map(serialize) });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "Invalid inquiry ID." });
    const result = await pool.query("SELECT * FROM inquiries WHERE id = $1", [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: "Inquiry not found." });
    res.json({ inquiry: serialize(result.rows[0]) });
  } catch (error) { next(error); }
});

router.patch("/:id/status", async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "Invalid inquiry ID." });
    if (!STATUSES.includes(status)) return res.status(400).json({ error: "Status must be New, Reviewed, or Resolved." });
    const result = await pool.query(
      "UPDATE inquiries SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *",
      [status, req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Inquiry not found." });
    res.json({ inquiry: serialize(result.rows[0]) });
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "Invalid inquiry ID." });
    const result = await pool.query("DELETE FROM inquiries WHERE id = $1 RETURNING id", [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: "Inquiry not found." });
    res.json({ message: "Inquiry deleted." });
  } catch (error) { next(error); }
});

export default router;
