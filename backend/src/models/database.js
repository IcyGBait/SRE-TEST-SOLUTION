const mysql = require("mysql2/promise");
const log4js = require("log4js");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const dbLogger = log4js.getLogger("db");

class Database {
  constructor() {
    this.connection = null;
    this.config = {
      host: process.env.DB_HOST || "tidb",
      port: parseInt(process.env.DB_PORT) || 4000,
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "sre_test",
      connectTimeout: 30000,
      acquireTimeout: 30000,
      timeout: 30000,
      charset: "utf8mb4",
      multipleStatements: true,
    };
  }
  async seedUsers() {
    const users = [
      { username: "admin", email: "admin@example.com", password: "admin123" },
      { username: "testuser", email: "user1@example.com", password: "test123" },
    ];

    for (const user of users) {
      const passwordHash = await bcrypt.hash(user.password, 10);

      await this.connection.execute(
        `INSERT INTO users (username, email, password_hash) 
         VALUES (?, ?, ?) 
         ON DUPLICATE KEY UPDATE password_hash = ?`,
        [user.username, user.email, passwordHash, passwordHash]
      );
    }

    console.log("Default users seeded successfully!");
  }

  async initialize() {
    try {
      await this.waitForDatabase();
      await this.createDatabase();

      this.connection = await mysql.createConnection({
        ...this.config,
        database: this.config.database,
      });

      // Ensure users table exists first
      await this.connection.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

      // Ensure user_tokens table exists
      await this.connection.execute(`
    CREATE TABLE IF NOT EXISTS user_tokens (
      id varchar(36) PRIMARY KEY,
      user_id INT NOT NULL,
      token_hash VARCHAR(255) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

      // Seed default users
      await this.seedUsers();

      dbLogger.info({
        timestamp: new Date().toISOString(),
        message: "Database connection established",
        host: this.config.host,
        database: this.config.database,
      });

      return this.connection;
    } catch (error) {
      dbLogger.error({
        timestamp: new Date().toISOString(),
        message: "Database initialization failed",
        error: error.message,
      });
      throw error;
    }
  }

  async waitForDatabase() {
    const maxRetries = 30;
    let retries = 0;

    while (retries < maxRetries) {
      try {
        const tempConnection = await mysql.createConnection({
          host: this.config.host,
          port: this.config.port,
          user: this.config.user,
          password: this.config.password,
          connectTimeout: 5000,
        });

        await tempConnection.execute("SELECT 1");
        await tempConnection.end();

        dbLogger.info({
          timestamp: new Date().toISOString(),
          message: "Database is ready",
        });
        return;
      } catch (error) {
        retries++;
        dbLogger.info({
          timestamp: new Date().toISOString(),
          message: `Waiting for database (attempt ${retries}/${maxRetries})`,
          error: error.code,
        });
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    throw new Error("Database not available after maximum retries");
  }

  async createDatabase() {
    try {
      const tempConnection = await mysql.createConnection({
        host: this.config.host,
        port: this.config.port,
        user: this.config.user,
        password: this.config.password,
      });

      await tempConnection.execute(
        `CREATE DATABASE IF NOT EXISTS ${this.config.database}`
      );
      await tempConnection.end();

      dbLogger.info({
        timestamp: new Date().toISOString(),
        message: "Database created or verified",
        database: this.config.database,
      });
    } catch (error) {
      dbLogger.error({
        timestamp: new Date().toISOString(),
        message: "Failed to create database",
        error: error.message,
      });
      throw error;
    }
  }

  async query(sql, params = []) {
    try {
      const startTime = Date.now();
      const [results] = await this.connection.execute(sql, params);
      const duration = Date.now() - startTime;

      dbLogger.info({
        timestamp: new Date().toISOString(),
        operation: "query",
        sql: sql.substring(0, 100) + (sql.length > 100 ? "..." : ""),
        duration: `${duration}ms`,
        rowsAffected: Array.isArray(results)
          ? results.length
          : results.affectedRows || 0,
      });

      return results;
    } catch (error) {
      dbLogger.error({
        timestamp: new Date().toISOString(),
        operation: "query_error",
        sql: sql,
        error: error.message,
      });
      throw error;
    }
  }

  async transaction(operations) {
    await this.connection.beginTransaction();

    try {
      const results = [];
      for (const operation of operations) {
        const result = await this.query(operation.sql, operation.params);
        results.push(result);
      }

      await this.connection.commit();

      dbLogger.info({
        timestamp: new Date().toISOString(),
        operation: "transaction_success",
        operationCount: operations.length,
      });

      return results;
    } catch (error) {
      await this.connection.rollback();

      dbLogger.error({
        timestamp: new Date().toISOString(),
        operation: "transaction_error",
        error: error.message,
      });

      throw error;
    }
  }

  async close() {
    if (this.connection) {
      await this.connection.end();
      dbLogger.info({
        timestamp: new Date().toISOString(),
        message: "Database connection closed",
      });
    }
  }
}

module.exports = new Database();
