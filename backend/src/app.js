const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const log4js = require("log4js");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const { authenticateToken } = require("./middleware/auth");
const db = require("./models/database");

// Configure log4js
// Replace the current log4js.configure() with:
log4js.configure({
  appenders: {
    console: {
      type: "console",
    },
    file: {
      type: "file",
      filename: "logs/app.log",
    },
  },
  categories: {
    default: { appenders: ["console", "file"], level: "info" },
    auth: { appenders: ["console", "file"], level: "info" },
    db: { appenders: ["console", "file"], level: "info" },
  },
});

const logger = log4js.getLogger("default");
const authLogger = log4js.getLogger("auth");

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  const clientIP =
    req.headers["x-forwarded-for"] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
    req.ip;

  logger.info({
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
    ipAddress: clientIP,
    userAgent: req.get("User-Agent"),
  });
  next();
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", authenticateToken, userRoutes);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "sre-backend",
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error({
    timestamp: new Date().toISOString(),
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
  });

  res.status(500).json({
    error: "Internal server error",
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use("*", (req, res) => {
  logger.warn({
    timestamp: new Date().toISOString(),
    message: "Route not found",
    url: req.url,
    method: req.method,
  });

  res.status(404).json({
    error: "Route not found",
    timestamp: new Date().toISOString(),
  });
});

// Initialize database and start server
async function startServer() {
  try {
    await db.initialize();
    logger.info("Database connection established");

    app.listen(PORT, "0.0.0.0", () => {
      logger.info({
        timestamp: new Date().toISOString(),
        message: "Server started",
        port: PORT,
        env: process.env.NODE_ENV,
      });
    });
  } catch (error) {
    logger.error({
      timestamp: new Date().toISOString(),
      message: "Failed to start server",
      error: error.message,
    });
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGTERM", () => {
  logger.info("Received SIGTERM, shutting down gracefully");
  server.close(() => {
    logger.info("Server closed");
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  logger.info("Received SIGINT, shutting down gracefully");
  process.exit(0);
});

startServer();
