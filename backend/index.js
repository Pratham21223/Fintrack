require("dotenv").config();
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const connectDB = require("./config/db");
const { connectRedis } = require("./config/redis");
const config = require("./config");
const logger = require("./utils/logger");

const authRoutes = require("./routes/authRoute");
const userRoutes = require("./routes/userRoutes");
const transactionRoutes = require("./routes/transactionRoute");
const dashboardRoutes = require("./routes/dashboardRoute");

const app = express();
// Vercel routes container traffic to PORT (80 by default; the Vercel image sets
// it explicitly). Fall back to the YAML value so local development and Docker
// keep working unchanged.
const PORT = process.env.PORT || config.server.port;

// Vercel, nginx, and Docker all forward requests through a single proxy hop.
// Trusting that hop makes express-rate-limit use the real client IP.
app.set("trust proxy", 1);

//Global middlewares
app.use(cors());
app.use(helmet()); // for secure headers

// Health probe used by Docker Compose and Vercel. Registered before the request
// logger and rate limiter so health checks do not spam the logs.
const healthCheck = (_req, res) => {
  res.status(200).json({ status: "ok" });
};

app.get("/health", healthCheck);
app.get("/api/health", healthCheck);

app.use(morgan(config.logging.format)); // request logging
if (logger.fileStream) {
  app.use(morgan(config.logging.fileFormat, { stream: logger.fileStream }));
}
app.use(express.json()); // parse JSON bodies

app.use(
  rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
  }),
);

//Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Unmatched API routes should stay JSON instead of falling through to the SPA.
app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// The Vercel container image copies the built SPA into backend/public. Local
// backend-only development does not have that directory, so the API still works
// on its own.
const publicDir = process.env.PUBLIC_DIR
  ? path.resolve(process.env.PUBLIC_DIR)
  : path.resolve(__dirname, "public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, { index: false }));

  // The docs site is mounted at /docs in the all-in-one container image.
  const docsDir = path.join(publicDir, "docs");
  if (fs.existsSync(docsDir)) {
    app.use("/docs", express.static(docsDir, { index: false }));
    app.use("/docs", (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      res.sendFile(path.join(docsDir, "index.html"));
    });
  }

  // SPA fallback for client-side routes. API and health paths are excluded.
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path === "/api" || req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(publicDir, "index.html"));
  });
}

//Error Handler
app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

//Db Setup
if (require.main === module) {
  connectDB().then(() => {
    connectRedis();
    app.listen(PORT, () => logger.info(`Server Started on port ${PORT}`));
  });
}

// Exported so integration tests can exercise the app without starting a server
module.exports = app;
