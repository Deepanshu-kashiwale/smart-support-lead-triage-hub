// import "dotenv/config";
// import express from "express";
// import cors from "cors";
// import { initializeDatabase, pool } from "./db.js";
// import inquiriesRouter from "./routes/inquiries.js";

// const app = express();
// const port = Number(process.env.PORT || 4000);
// const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
//   .split(",").map(origin => origin.trim().replace(/\/$/, "")).filter(Boolean);

// app.use(cors({
//   origin(origin, callback) {
//     if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) return callback(null, true);
//     return callback(new Error("Origin not allowed by CORS."));
//   }
// }));
// app.use(express.json({ limit: "1mb" }));

// app.get("/api/health", async (_req, res) => {
//   try {
//     await pool.query("SELECT 1");
//     res.json({ status: "ok", database: "connected" });
//   } catch {
//     res.status(503).json({ status: "error", database: "unavailable" });
//   }
// });

// app.get("/", (req, res) => {
//   res.status(200).json({
//     success: true,
//     message: "Smart Support & Lead Triage Hub API is running 🚀"
//   });
// });

// app.use("/api/inquiries", inquiriesRouter);

// app.use((req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` }));

// app.use((error, _req, res, _next) => {
//   console.error("[API error]", error.message);
//   if (error.message === "Origin not allowed by CORS.") return res.status(403).json({ error: error.message });
//   res.status(500).json({ error: "Something went wrong on the server. Please try again." });
// });

// initializeDatabase()
//   .then(() => app.listen(port, () => console.log(`API listening on http://localhost:${port}`)))
//   .catch(error => {
//     console.error("Could not initialize database:", error);
//     process.exit(1);
//   });

// process.on("SIGINT", async () => { await pool.end(); process.exit(0); });
// process.on("SIGTERM", async () => { await pool.end(); process.exit(0); });


import "dotenv/config";
import express from "express";
import cors from "cors";
import { initializeDatabase, pool } from "./db.js";
import inquiriesRouter from "./routes/inquiries.js";

const app = express();
const port = Number(process.env.PORT || 4000);

// Allowed frontend origins
const allowedOrigins = (process.env.CLIENT_ORIGIN ||
  "http://localhost:5173,http://localhost:5174")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

// CORS configuration
app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/$/, "");

      if (
        !origin ||
        allowedOrigins.includes("*") ||
        allowedOrigins.includes(normalizedOrigin)
      ) {
        return callback(null, true);
      }

      console.error("[CORS] Blocked origin:", origin);
      console.error("[CORS] Allowed origins:", allowedOrigins);

      return callback(new Error("Origin not allowed by CORS."));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  })
);

// Body parser
app.use(express.json({ limit: "1mb" }));

// Root route
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Smart Support & Lead Triage Hub API is running 🚀",
  });
});

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("[Database Health Check]", error.message);

    res.status(503).json({
      status: "error",
      database: "unavailable",
    });
  }
});

// Inquiry routes
app.use("/api/inquiries", inquiriesRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.path}`,
  });
});

// Global error handler
app.use((error, _req, res, _next) => {
  console.error("[API error]", error.message);

  if (error.message === "Origin not allowed by CORS.") {
    return res.status(403).json({
      error: error.message,
    });
  }

  res.status(500).json({
    error: "Something went wrong on the server. Please try again.",
  });
});

// Start server
initializeDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`API listening on port ${port}`);
      console.log("[CORS] Allowed origins:", allowedOrigins);
    });
  })
  .catch((error) => {
    console.error("Could not initialize database:", error);
    process.exit(1);
  });

// Graceful shutdown
process.on("SIGINT", async () => {
  await pool.end();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await pool.end();
  process.exit(0);
});

export default app;