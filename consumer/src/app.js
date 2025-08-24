const { Kafka } = require("kafkajs");
const log4js = require("log4js");
require("dotenv").config();

// Configure log4js for structured logging
log4js.configure({
  appenders: {
    console: {
      type: "console",
    },
    file: {
      type: "file",
      filename: "logs/consumer.log",
    },
  },
  categories: {
    default: { appenders: ["console", "file"], level: "info" },
    kafka: { appenders: ["console", "file"], level: "info" },
    cdc: { appenders: ["console", "file"], level: "info" },
  },
});

const logger = log4js.getLogger("default");
const kafkaLogger = log4js.getLogger("kafka");
const cdcLogger = log4js.getLogger("cdc");

class DatabaseChangeConsumer {
  constructor() {
    this.kafka = null;
    this.consumer = null;
    this.running = false;

    this.config = {
      brokers: (process.env.KAFKA_BROKERS || "kafka:9092").split(","),
      topics: (process.env.KAFKA_TOPICS || "db-changes").split(","),
      groupId: process.env.CONSUMER_GROUP_ID || "db-changes-consumer",
      clientId: process.env.CLIENT_ID || "sre-consumer",
    };
  }

  async initialize() {
    try {
      logger.info({
        timestamp: new Date().toISOString(),
        message: "Initializing Kafka consumer",
        brokers: this.config.brokers,
        topics: this.config.topics,
        groupId: this.config.groupId,
      });

      // Create Kafka instance
      this.kafka = new Kafka({
        clientId: this.config.clientId,
        brokers: this.config.brokers,
        connectionTimeout: 30000,
        requestTimeout: 30000,
        retry: {
          initialRetryTime: 100,
          retries: 8,
        },
      });

      // Create consumer
      this.consumer = this.kafka.consumer({
        groupId: this.config.groupId,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
      });

      // Error handling
      this.consumer.on("consumer.crash", (error) => {
        kafkaLogger.error({
          timestamp: new Date().toISOString(),
          event: "consumer_crash",
          error: error.message,
          stack: error.stack,
        });
      });

      this.consumer.on("consumer.disconnect", () => {
        kafkaLogger.warn({
          timestamp: new Date().toISOString(),
          event: "consumer_disconnect",
        });
      });

      this.consumer.on("consumer.connect", () => {
        kafkaLogger.info({
          timestamp: new Date().toISOString(),
          event: "consumer_connect",
        });
      });

      logger.info({
        timestamp: new Date().toISOString(),
        message: "Kafka consumer initialized successfully",
      });
    } catch (error) {
      logger.error({
        timestamp: new Date().toISOString(),
        message: "Failed to initialize Kafka consumer",
        error: error.message,
      });
      throw error;
    }
  }

  async start() {
    try {
      this.running = true;

      // Connect to Kafka
      await this.consumer.connect();
      kafkaLogger.info({
        timestamp: new Date().toISOString(),
        message: "Connected to Kafka cluster",
      });

      // Subscribe to topics
      for (const topic of this.config.topics) {
        await this.consumer.subscribe({
          topic: topic,
          fromBeginning: false,
        });
        kafkaLogger.info({
          timestamp: new Date().toISOString(),
          message: "Subscribed to topic",
          topic: topic,
        });
      }

      // Start consuming messages
      await this.consumer.run({
        eachMessage: async ({ topic, partition, message, heartbeat }) => {
          try {
            await this.processMessage(topic, partition, message);
            await heartbeat();
          } catch (error) {
            cdcLogger.error({
              timestamp: new Date().toISOString(),
              message: "Error processing message",
              topic: topic,
              partition: partition,
              offset: message.offset,
              error: error.message,
            });
          }
        },
      });

      logger.info({
        timestamp: new Date().toISOString(),
        message: "Database change consumer started successfully",
        topics: this.config.topics,
      });
    } catch (error) {
      logger.error({
        timestamp: new Date().toISOString(),
        message: "Failed to start consumer",
        error: error.message,
      });
      throw error;
    }
  }

  async processMessage(topic, partition, message) {
    try {
      const messageValue = message.value?.toString();
      if (!messageValue) {
        return;
      }

      // Parse the CDC message
      const changeData = JSON.parse(messageValue);

      // Extract relevant information
      const processedChange = this.extractChangeInfo(changeData);

      if (processedChange) {
        // Log the database change in structured format
        cdcLogger.info({
          timestamp: new Date().toISOString(),
          source: "database_cdc",
          topic: topic,
          partition: partition,
          offset: message.offset,
          operation: processedChange.operation,
          table: processedChange.table,
          database: processedChange.database,
          primaryKey: processedChange.primaryKey,
          changeData: processedChange.data,
          changeTimestamp: processedChange.timestamp,
        });

        // Also log to console in a readable format
        console.log(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            operation: processedChange.operation,
            table: processedChange.table,
            data: processedChange.data,
            level: "INFO",
            source: "CDC",
          })
        );
      }
    } catch (error) {
      cdcLogger.error({
        timestamp: new Date().toISOString(),
        message: "Failed to process CDC message",
        topic: topic,
        partition: partition,
        messageKey: message.key?.toString(),
        error: error.message,
        rawMessage: message.value?.toString(),
      });
    }
  }

  extractChangeInfo(rawChange) {
    try {
      // Handle different CDC message formats
      // TiCDC sends messages in a specific format

      if (rawChange.payload) {
        // Standard CDC format
        const payload = rawChange.payload;

        return {
          operation: this.mapOperation(payload.op || rawChange.type),
          table: payload.source?.table || rawChange.table,
          database: payload.source?.db || rawChange.database,
          timestamp: payload.ts_ms
            ? new Date(payload.ts_ms).toISOString()
            : new Date().toISOString(),
          primaryKey: this.extractPrimaryKey(payload.after || payload.before),
          data: {
            before: payload.before,
            after: payload.after,
          },
        };
      } else if (rawChange.type) {
        // Direct TiCDC format
        return {
          operation: this.mapOperation(rawChange.type),
          table: rawChange.table,
          database: rawChange.database,
          timestamp: new Date().toISOString(),
          primaryKey: this.extractPrimaryKey(rawChange.data),
          data: rawChange.data,
        };
      } else {
        // Fallback for unknown formats
        return {
          operation: "UNKNOWN",
          table: "unknown",
          database: "unknown",
          timestamp: new Date().toISOString(),
          primaryKey: null,
          data: rawChange,
        };
      }
    } catch (error) {
      cdcLogger.error({
        timestamp: new Date().toISOString(),
        message: "Failed to extract change info",
        error: error.message,
        rawData: rawChange,
      });
      return null;
    }
  }

  mapOperation(op) {
    const operationMap = {
      c: "INSERT",
      u: "UPDATE",
      d: "DELETE",
      r: "READ",
      insert: "INSERT",
      update: "UPDATE",
      delete: "DELETE",
      INSERT: "INSERT",
      UPDATE: "UPDATE",
      DELETE: "DELETE",
    };

    return operationMap[op] || op || "UNKNOWN";
  }

  extractPrimaryKey(data) {
    if (!data || typeof data !== "object") {
      return null;
    }

    // Common primary key field names
    const pkFields = ["id", "Id", "ID", "_id", "pk"];

    for (const field of pkFields) {
      if (data[field] !== undefined) {
        return { [field]: data[field] };
      }
    }

    return null;
  }

  async stop() {
    try {
      this.running = false;

      if (this.consumer) {
        await this.consumer.disconnect();
        kafkaLogger.info({
          timestamp: new Date().toISOString(),
          message: "Consumer disconnected",
        });
      }

      logger.info({
        timestamp: new Date().toISOString(),
        message: "Database change consumer stopped",
      });
    } catch (error) {
      logger.error({
        timestamp: new Date().toISOString(),
        message: "Error stopping consumer",
        error: error.message,
      });
    }
  }
}

// Main execution
async function main() {
  const consumer = new DatabaseChangeConsumer();

  try {
    // Initialize and start consumer
    await consumer.initialize();
    await consumer.start();

    // Handle graceful shutdown
    process.on("SIGTERM", async () => {
      logger.info("Received SIGTERM, shutting down gracefully");
      await consumer.stop();
      process.exit(0);
    });

    process.on("SIGINT", async () => {
      logger.info("Received SIGINT, shutting down gracefully");
      await consumer.stop();
      process.exit(0);
    });
  } catch (error) {
    logger.error({
      timestamp: new Date().toISOString(),
      message: "Consumer failed to start",
      error: error.message,
    });
    process.exit(1);
  }
}

// Start the consumer
main().catch((error) => {
  console.error("Unhandled error:", error);
  process.exit(1);
});
