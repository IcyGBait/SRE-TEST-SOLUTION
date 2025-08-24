const express = require("express");
const log4js = require("log4js");
const db = require("../models/database");

const router = express.Router();
const logger = log4js.getLogger("default");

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

// Get current user profile
router.get("/profile", async (req, res) => {
  const clientIP = getClientIP(req);

  try {
    const user = await db.query(
      "SELECT id, username, email, created_at FROM users WHERE id = ?",
      [req.user.userId]
    );

    if (user.length === 0) {
      logger.warn({
        timestamp: new Date().toISOString(),
        action: "get_profile",
        result: "failed",
        reason: "user_not_found",
        userId: req.user.userId,
        ipAddress: clientIP,
      });
      return res.status(404).json({ error: "User not found" });
    }

    logger.info({
      timestamp: new Date().toISOString(),
      action: "get_profile",
      result: "success",
      userId: req.user.userId,
      ipAddress: clientIP,
    });

    res.json(user[0]);
  } catch (error) {
    logger.error({
      timestamp: new Date().toISOString(),
      action: "get_profile",
      result: "error",
      error: error.message,
      userId: req.user.userId,
      ipAddress: clientIP,
    });

    res.status(500).json({ error: "Internal server error" });
  }
});

// Update user profile
router.put("/profile", async (req, res) => {
  const { email } = req.body;
  const clientIP = getClientIP(req);

  try {
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    // Check if email is already taken by another user
    const existingUser = await db.query(
      "SELECT id FROM users WHERE email = ? AND id != ?",
      [email, req.user.userId]
    );

    if (existingUser.length > 0) {
      logger.warn({
        timestamp: new Date().toISOString(),
        action: "update_profile",
        result: "failed",
        reason: "email_taken",
        userId: req.user.userId,
        email: email,
        ipAddress: clientIP,
      });
      return res.status(409).json({ error: "Email already in use" });
    }

    // Update user email
    await db.query(
      "UPDATE users SET email = ?, updated_at = NOW() WHERE id = ?",
      [email, req.user.userId]
    );

    logger.info({
      timestamp: new Date().toISOString(),
      action: "update_profile",
      result: "success",
      userId: req.user.userId,
      email: email,
      ipAddress: clientIP,
    });

    res.json({ message: "Profile updated successfully" });
  } catch (error) {
    logger.error({
      timestamp: new Date().toISOString(),
      action: "update_profile",
      result: "error",
      error: error.message,
      userId: req.user.userId,
      ipAddress: clientIP,
    });

    res.status(500).json({ error: "Internal server error" });
  }
});

// Get all users (admin-like endpoint for testing)
router.get("/all", async (req, res) => {
  const clientIP = getClientIP(req);

  try {
    const users = await db.query(
      "SELECT id, username, email, created_at FROM users ORDER BY created_at DESC"
    );

    logger.info({
      timestamp: new Date().toISOString(),
      action: "get_all_users",
      result: "success",
      userId: req.user.userId,
      userCount: users.length,
      ipAddress: clientIP,
    });

    res.json(users);
  } catch (error) {
    logger.error({
      timestamp: new Date().toISOString(),
      action: "get_all_users",
      result: "error",
      error: error.message,
      userId: req.user.userId,
      ipAddress: clientIP,
    });

    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
