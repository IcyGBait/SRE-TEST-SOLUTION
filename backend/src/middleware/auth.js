const jwt = require("jsonwebtoken");
const log4js = require("log4js");
const db = require("../models/database");

const authLogger = log4js.getLogger("auth");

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

async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  const clientIP = getClientIP(req);

  if (!token) {
    authLogger.warn({
      timestamp: new Date().toISOString(),
      action: "auth_middleware",
      result: "failed",
      reason: "no_token",
      url: req.url,
      ipAddress: clientIP,
    });
    return res.status(401).json({ error: "Access token required" });
  }

  try {
    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if token exists in database and is not expired
    const tokenRecord = await db.query(
      "SELECT user_id, expires_at FROM user_tokens WHERE token_hash = ? AND expires_at > NOW()",
      [token]
    );

    if (tokenRecord.length === 0) {
      authLogger.warn({
        timestamp: new Date().toISOString(),
        action: "auth_middleware",
        result: "failed",
        reason: "token_not_found_or_expired",
        userId: decoded.userId,
        url: req.url,
        ipAddress: clientIP,
      });
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // Token is valid, add user info to request
    req.user = decoded;
    req.tokenRecord = tokenRecord[0];

    authLogger.debug({
      timestamp: new Date().toISOString(),
      action: "auth_middleware",
      result: "success",
      userId: decoded.userId,
      username: decoded.username,
      url: req.url,
      ipAddress: clientIP,
    });

    next();
  } catch (error) {
    authLogger.error({
      timestamp: new Date().toISOString(),
      action: "auth_middleware",
      result: "error",
      error: error.message,
      url: req.url,
      ipAddress: clientIP,
    });

    return res.status(403).json({ error: "Invalid token" });
  }
}

module.exports = {
  authenticateToken,
};
