const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const log4js = require("log4js");
const db = require("../models/database");

const router = express.Router();
const authLogger = log4js.getLogger("auth");

// Helper function to get client IP
function getClientIP(req) {
  return (
    req.headers["x-forwarded-for"] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
    req.ip ||
    "unknown"
  );
}

// Register endpoint
router.post("/register", async (req, res) => {
  const { username, email, password } = req.body;
  const clientIP = getClientIP(req);

  try {
    // Validate input
    if (!username || !email || !password) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        action: "register_attempt",
        result: "failed",
        reason: "missing_fields",
        ipAddress: clientIP,
      });
      return res
        .status(400)
        .json({ error: "Username, email, and password are required" });
    }

    // Check if user already exists
    const existingUser = await db.query(
      "SELECT id FROM users WHERE username = ? OR email = ?",
      [username, email]
    );

    if (existingUser.length > 0) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        action: "register_attempt",
        result: "failed",
        reason: "user_exists",
        username: username,
        ipAddress: clientIP,
      });
      return res.status(409).json({ error: "User already exists" });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Insert new user
    const result = await db.query(
      "INSERT INTO users (username, email, password_hash, created_at) VALUES (?, ?, ?, NOW())",
      [username, email, hashedPassword]
    );

    authLogger.info({
      timestamp: new Date().toISOString(),
      userId: result.insertId,
      action: "register",
      result: "success",
      username: username,
      email: email,
      ipAddress: clientIP,
    });

    res.status(201).json({
      message: "User registered successfully",
      userId: result.insertId,
    });
  } catch (error) {
    authLogger.error({
      timestamp: new Date().toISOString(),
      action: "register",
      result: "error",
      error: error.message,
      ipAddress: clientIP,
    });

    res.status(500).json({ error: "Internal server error" });
  }
});

// Login endpoint
router.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const clientIP = getClientIP(req);

  try {
    // Validate input
    if (!username || !password) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        action: "login_attempt",
        result: "failed",
        reason: "missing_credentials",
        ipAddress: clientIP,
      });
      return res
        .status(400)
        .json({ error: "Username and password are required" });
    }

    // Find user
    const users = await db.query(
      "SELECT id, username, email, password_hash FROM users WHERE username = ? OR email = ?",
      [username, username]
    );

    if (users.length === 0) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        action: "login_attempt",
        result: "failed",
        reason: "user_not_found",
        username: username,
        ipAddress: clientIP,
      });
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = users[0];

    // Verify password
    const passwordValid = await bcrypt.compare(password, user.password_hash);

    if (!passwordValid) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        userId: user.id,
        action: "login_attempt",
        result: "failed",
        reason: "invalid_password",
        username: username,
        ipAddress: clientIP,
      });
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Generate JWT token
    const tokenPayload = {
      userId: user.id,
      username: user.username,
      email: user.email,
    };

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, {
      expiresIn: "24h",
    });
    const tokenId = uuidv4();

    // Store token in database
    await db.query(
      "INSERT INTO user_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR), NOW())",
      [tokenId, user.id, token]
    );

    // Log successful login
    authLogger.info({
      timestamp: new Date().toISOString(),
      userId: user.id,
      action: "login",
      result: "success",
      username: user.username,
      ipAddress: clientIP,
      tokenId: tokenId,
    });

    res.json({
      message: "Login successful",
      token: token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    authLogger.error({
      timestamp: new Date().toISOString(),
      action: "login",
      result: "error",
      error: error.message,
      username: username,
      ipAddress: clientIP,
    });

    res.status(500).json({ error: "Internal server error" });
  }
});

// Logout endpoint
router.post("/logout", async (req, res) => {
  const token = req.headers.authorization?.split(" ")[1];
  const clientIP = getClientIP(req);

  try {
    if (!token) {
      return res.status(400).json({ error: "Token required" });
    }

    // Decode token to get user info
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Remove token from database
    await db.query("DELETE FROM user_tokens WHERE token_hash = ?", [token]);

    authLogger.info({
      timestamp: new Date().toISOString(),
      userId: decoded.userId,
      action: "logout",
      result: "success",
      username: decoded.username,
      ipAddress: clientIP,
    });

    res.json({ message: "Logout successful" });
  } catch (error) {
    authLogger.error({
      timestamp: new Date().toISOString(),
      action: "logout",
      result: "error",
      error: error.message,
      ipAddress: clientIP,
    });

    res.status(500).json({ error: "Internal server error" });
  }
});

// Verify token endpoint
router.get("/verify", async (req, res) => {
  const token = req.headers.authorization?.split(" ")[1];
  const clientIP = getClientIP(req);

  try {
    if (!token) {
      return res.status(401).json({ error: "Token required" });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if token exists in database and is not expired
    const tokenRecord = await db.query(
      "SELECT user_id FROM user_tokens WHERE token_hash = ? AND expires_at > NOW()",
      [token]
    );

    if (tokenRecord.length === 0) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        action: "token_verify",
        result: "failed",
        reason: "token_not_found_or_expired",
        ipAddress: clientIP,
      });
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    authLogger.info({
      timestamp: new Date().toISOString(),
      userId: decoded.userId,
      action: "token_verify",
      result: "success",
      username: decoded.username,
      ipAddress: clientIP,
    });

    res.json({
      valid: true,
      user: {
        id: decoded.userId,
        username: decoded.username,
        email: decoded.email,
      },
    });
  } catch (error) {
    authLogger.error({
      timestamp: new Date().toISOString(),
      action: "token_verify",
      result: "error",
      error: error.message,
      ipAddress: clientIP,
    });

    res.status(401).json({ error: "Invalid token" });
  }
});

module.exports = router;
