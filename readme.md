# How to run

run setup.sh

# IMPORTANT

Will clear out all running containers!

# SRE Assignment - Full Stack Application with Monitoring

A complete full-stack application demonstrating authentication, database integration, containerization, and real-time monitoring capabilities using Change Data Capture (CDC).

## Architecture Overview

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Frontend  │───▶│   Backend   │───▶│    TiDB     │
│   (React)   │    │  (Node.js)  │    │ (Database)  │
└─────────────┘    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                   ┌─────────────┐    ┌─────────────┐
                   │    Kafka    │◀───│   TiCDC     │
                   │  (Message   │    │ (Change     │
                   │   Queue)    │    │  Capture)   │
                   └─────────────┘    └─────────────┘
                           │
                           ▼
                   ┌─────────────┐
                   │  Consumer   │
                   │ (Real-time  │
                   │ Processing) │
                   └─────────────┘
```

## Technology Stack

- **Frontend**: React (basic UI)
- **Backend**: Node.js with Express.js
- **Database**: TiDB with Change Data Capture (CDC)
- **Message Queue**: Apache Kafka
- **Logging**: log4js with structured JSON output
- **Containerization**: Docker & Docker Compose
- **Authentication**: JWT tokens stored in database

## Features

### 1. Authentication System

- User registration and login
- JWT token-based authentication
- Token storage in database with expiration
- Structured logging of all authentication events

### 2. Database Change Monitoring

- **TiCDC Integration**: Captures all database changes (INSERT/UPDATE/DELETE)
- **Real-time Processing**: Changes are streamed to Kafka in real-time
- **Structured Logging**: All database changes logged in JSON format

### 3. Comprehensive Logging

- **User Activities**: Every login logged with timestamp, user ID, IP address
- **Database Changes**: All table modifications captured and logged
- **API Requests**: Structured logging of all HTTP requests
- **System Events**: Service startup, errors, and performance metrics

## Quick Start

### Prerequisites

- Docker and Docker Compose
- At least 4GB RAM available for containers

### Single Command Deployment

```bash
# Clone the repository
git clone <your-repo-url>
cd sre-assignment

# Make scripts executable
chmod +x scripts/*.sh

# Start the entire application stack
docker-compose up --build
```

### Access Points

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **TiDB Database**: localhost:4000 (MySQL protocol)
- **Kafka**: localhost:9092

### Default Login Credentials

- **Admin User**: username `admin`, password `admin123`
- **Test User**: username `testuser`, password `test123`

## Service Details

### Frontend (React)

- **Port**: 3000
- **Features**: Basic login/register forms, user dashboard
- **Authentication**: Stores JWT in localStorage, sends in Authorization header

### Backend (Node.js/Express)

- **Port**: 3001
- **Endpoints**:
  - `POST /api/auth/login` - User authentication
  - `POST /api/auth/register` - User registration
  - `GET /api/auth/verify` - Token verification
  - `GET /api/users/profile` - Get user profile (protected)
  - `GET /api/users/all` - List all users (protected)
- **Logging**: Structured JSON logs with log4js

### Database (TiDB)

- **Port**: 4000
- **Tables**: users, user_tokens, activity_logs, test_data
- **CDC**: Configured to capture all changes to Kafka

### Message Queue (Kafka)

- **Port**: 9092
- **Topics**:
  - `db-changes` - Database change events from TiCDC
  - `user-activities` - User activity events (optional)

### Consumer Service

- **Function**: Processes database changes from Kafka
- **Output**: Structured JSON logs of all database modifications

## Monitoring and Observability

### Log Formats

**User Login Event:**

```json
{
  "timestamp": "2025-08-24T10:30:00.000Z",
  "userId": 1,
  "action": "login",
  "username": "admin",
  "ipAddress": "192.168.1.100",
  "level": "INFO"
}
```

**Database Change Event:**

```json
{
  "timestamp": "2025-08-24T10:30:05.000Z",
  "operation": "INSERT",
  "table": "users",
  "database": "sre_test",
  "data": {
    "after": { "id": 2, "username": "newuser", "email": "new@example.com" }
  },
  "level": "INFO",
  "source": "CDC"
}
```

### Viewing Logs

**Real-time log monitoring:**

```bash
# All services
docker-compose logs -f

# Specific services
docker-compose logs -f backend
docker-compose logs -f consumer
docker-compose logs -f ticdc
```

**Log files:**

```bash
# Backend logs
docker exec backend cat logs/app.log

# Consumer logs
docker exec consumer cat logs/consumer.log
```

## Testing the Application

### 1. Test Authentication

1. Open http://localhost:3000
2. Login with admin/admin123
3. Check backend logs for structured login events

### 2. Test Database Change Monitoring

1. Login to the application
2. Register a new user
3. Check consumer logs for INSERT events
4. Update user profile
5. Check consumer logs for UPDATE events

### 3. Direct Database Testing

```bash
# Connect to TiDB directly
docker exec -it tidb mysql -h127.0.0.1 -P4000 -uroot sre_test

# Insert test data
INSERT INTO test_data (name, value) VALUES ('Test CDC', 'Change capture test');

# Check consumer logs for the change event
docker-compose logs consumer
```

## Development

### Local Development Setup

```bash
# Backend development
cd backend
npm install
npm run dev

# Frontend development
cd frontend
npm install
npm start

# Consumer development
cd consumer
npm install
npm run dev
```

### Environment Variables

```bash
# Backend (.env)
DB_HOST=localhost
DB_PORT=4000
DB_USER=root
DB_PASSWORD=
DB_NAME=sre_test
JWT_SECRET=your-jwt-secret
KAFKA_BROKERS=localhost:9092

# Frontend (.env)
REACT_APP_API_URL=http://localhost:3001

# Consumer (.env)
KAFKA_BROKERS=localhost:9092
KAFKA_TOPICS=db-changes
CONSUMER_GROUP_ID=db-changes-consumer
```

## Troubleshooting

### Common Issues

**1. Services won't start:**

```bash
# Check if ports are available
netstat -tlnp | grep :3000
netstat -tlnp | grep :3001
netstat -tlnp | grep :4000
netstat -tlnp | grep :9092

# Restart with fresh containers
docker-compose down -v
docker-compose up --build
```

**2. Database connection issues:**

```bash
# Check TiDB health
docker-compose logs tidb

# Test database connection
docker exec tidb mysql -h127.0.0.1 -P4000 -uroot -e "SHOW DATABASES;"
```

**3. Kafka/CDC issues:**

```bash
# Check Kafka topics
docker exec kafka kafka-topics --list --bootstrap-server localhost:9092

# Check TiCDC status
docker-compose logs ticdc

# Restart CDC components
docker-compose restart ticdc kafka zookeeper
```

**4. Consumer not receiving messages:**

```bash
# Check consumer logs
docker-compose logs consumer

# Verify Kafka connectivity
docker exec consumer nc -zv kafka 9092
```

### Log Analysis

**Find authentication events:**

```bash
docker-compose logs backend | grep "login\|register"
```

**Monitor database changes:**

```bash
docker-compose logs consumer | grep "CDC"
```

**Service health:**

```bash
curl http://localhost:3001/api/health
```

## Architecture Decisions

### Why TiDB?

- **Requirement**: Assignment specifically required TiDB
- **CDC Support**: Built-in Change Data Capture capabilities
- **MySQL Compatibility**: Can use existing MySQL drivers and tools

### Why Kafka for CDC?

- **Decoupling**: Database changes don't directly affect consumers
- **Reliability**: Message persistence and replay capabilities
- **Scalability**: Multiple consumers can process the same changes
- **Ordering**: Maintains order of database operations

### Why log4js?

- **Structured Logging**: JSON format for easy parsing and analysis
- **Multiple Appenders**: Console and file output simultaneously
- **Log Levels**: Different severity levels for filtering
- **Performance**: Asynchronous logging for high-throughput applications

## Security Considerations

- **JWT Secrets**: Change JWT_SECRET in production
- **Database Access**: TiDB exposed only within Docker network
- **CORS Configuration**: Frontend URL whitelisted in backend
- **Input Validation**: Basic validation on all user inputs
- **Password Hashing**: bcrypt with 12 salt rounds

## Production Considerations

- **Monitoring**: Add Prometheus metrics and Grafana dashboards
- **High Availability**: TiDB cluster setup with multiple nodes
- **Load Balancing**: Multiple backend instances behind load balancer
- **Log Management**: Central log aggregation with ELK stack
- **Security**: HTTPS, proper authentication, input sanitization
- **Backup Strategy**: Regular database backups and disaster recovery plan

## Assignment Compliance

✅ **Part 1 - Simple Development**

- [x] Node.js backend with RESTful API
- [x] React frontend with authentication
- [x] TiDB database integration
- [x] JWT token management in database

✅ **Part 2 - DevOps Implementation**

- [x] Docker containers for all services
- [x] Docker Compose orchestration
- [x] TiDB in Docker environment
- [x] Apache Kafka integration
- [x] Automatic database initialization

✅ **Part 3 - SRE Implementation**

- [x] log4js structured logging (JSON format)
- [x] User login activity logging
- [x] TiDB CDC for database change monitoring
- [x] Kafka consumer for real-time processing
- [x] All components in docker-compose.yml

**Single Command Deployment**: ✅ `docker-compose up --build`
