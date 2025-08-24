#!/bin/bash
# Create Kafka topics for the SRE assignment

echo "Waiting for Kafka to be ready..."
sleep 10

echo "Creating Kafka topics..."

# Create topic for database changes
kafka-topics --create \
  --topic db-changes \
  --bootstrap-server kafka:9092 \
  --replication-factor 1 \
  --partitions 3 \
  --if-not-exists

# Create topic for user activities (optional)
kafka-topics --create \
  --topic user-activities \
  --bootstrap-server kafka:9092 \
  --replication-factor 1 \
  --partitions 1 \
  --if-not-exists

echo "Listing created topics:"
kafka-topics --list --bootstrap-server kafka:9092

echo "Topics created successfully!"