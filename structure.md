# Project Structure

```
sre-assignment/
├── README.md                           # Main documentation
├── PROJECT_STRUCTURE.md                # This file
├── docker-compose.yml                  # Main orchestration file
├── .env.example                        # Environment variables template
├── setup.sh                            # Automated setup script
│
├── backend/                            # Node.js API Server
│   ├── Dockerfile                      # Backend container config
│   ├── package.json                    # Dependencies and scripts
│   ├── .env                           # Environment variables (create from .env.example)
│   └── src/
│       ├── app.js                      # Main application file
│       ├── models/
│       │   └── database.js             # Database connection and queries
│       ├── routes/
│       │   ├── auth.js                 # Authentication endpoints
│       │   └── users.js                # User management endpoints
│       └── middleware/
│           └── auth.js                 # JWT authentication middleware
│
├── frontend/                           # React Application
│   ├── Dockerfile                      # Frontend container config
│   ├── package.json                    # Dependencies and scripts
│   ├── nginx.conf                      # Nginx configuration for production
│   ├── public/
│   │   └── index.html                  # Main HTML template
│   └── src/
│       ├── index.js                    # React entry point
│       ├── index.css                   # Global styles
│       ├── App.js                      # Main React component
│       └── App.css                     # Component styles
│
├── consumer/                           # Kafka Consumer Service
│   ├── Dockerfile                      # Consumer container config
│   ├── package.json                    # Dependencies and scripts
│   └── src/
│       └── app.js                      # Kafka consumer for CDC events
│
├── database/                           # Database Configuration
│   ├── schema.sql                      # Database schema creation
│   └── seed.sql                        # Initial data population
│
├── config/                             # Configuration Files
│   └── changefeed.toml                 # TiCDC changefeed configuration
│
└── scripts/                            # Utility Scripts
    ├── wait-for-it.sh                  # Service dependency waiting script
    └── create-topics.sh                # Kafka topic creation script
```

## File Descriptions

### Core Configuration

- **docker-compose.yml**: Orchestrates all services with proper dependencies
- **README.md**: Complete documentation and usage instructions
- **.env.example**: Template for environment variables
- **setup.sh**: Automated setup and health checking script

### Backend Service (/backend)

- **app.js**: Express server with middleware, routes, and logging setup
- **routes/auth.js**: Login, register, logout, token verification endpoints
- **routes/users.js**: Protected user profile and management endpoints
- **middleware/auth.js**: JWT token validation middleware
- **models/database.js**: TiDB connection, query execution, transaction handling

### Frontend Service (/frontend)

- **App.js**: Main React component with login/register forms and dashboard
- **index.js**: React application entry point
- **nginx.conf**: Production web server configuration
- **Dockerfile**: Multi-stage build (React build + nginx serve)

### Consumer Service (/consumer)

- **app.js**: Kafka consumer that processes CDC events from database changes
- Structured logging of all database modifications in real-time

### Database Setup (/database)

- **schema.sql**: Creates tables (users, user_tokens, activity_logs, test_data)
- **seed.sql**: Inserts default users and test data

### Configuration (/config)

- **changefeed.toml**: TiCDC configuration for capturing database changes

### Scripts (/scripts)

- **wait-for-it.sh**: Ensures services start in correct order
- **create-topics.sh**: Creates necessary Kafka topics

## Service Dependencies

```
┌─────────────────────────────────────────────────────────┐
│                    Startup Order                        │
├─────────────────────────────────────────────────────────┤
│ 1. Zookeeper                                           │
│ 2. PD (Placement Driver)                               │
│ 3. TiKV (Storage Engine)                               │
│ 4. TiDB (SQL Layer)                                    │
│ 5. Kafka (Message Broker)                              │
│ 6. TiCDC (Change Data Capture)                         │
│ 7. Backend (API Server)                                │
│ 8. Frontend (React App)                                │
│ 9. Consumer (CDC Event Processor)                      │
└─────────────────────────────────────────────────────────┘
```

## Key Features by Service

### Backend

- ✅ JWT authentication with database token storage
- ✅ Structured JSON logging with log4js
- ✅ RESTful API design
- ✅ Input validation and error handling
- ✅ CORS configuration
- ✅ Health check endpoints

### Frontend

- ✅ React-based user interface
- ✅ Login and registration forms
- ✅ JWT token management
- ✅ Protected routes
- ✅ User dashboard with real-time data

### Consumer

- ✅ Kafka consumer for CDC events
- ✅ Real-time database change processing
- ✅ Structured logging of all modifications
- ✅ Support for multiple message formats

### Database

- ✅ TiDB with CDC capabilities
- ✅ Automatic schema initialization
- ✅ Seed data for testing
- ✅ Proper indexing and relationships

### Infrastructure

- ✅ Complete Docker containerization
- ✅ Service orchestration with health checks
- ✅ Automatic dependency management
- ✅ Volume persistence for data

## Development Workflow

1. **Initial Setup**: Run `./setup.sh` for automated deployment
2. **Development**: Modify code in respective service directories
3. **Testing**: Use default credentials to test authentication flow
4. **Monitoring**: Watch logs with `docker-compose logs -f [service]`
5. **Database Changes**: Monitor consumer logs for CDC events
6. **Troubleshooting**: Check individual service health and logs

## Production Readiness Checklist

- [ ] Change JWT_SECRET in production
- [ ] Configure proper CORS origins
- [ ] Set up HTTPS with proper certificates
- [ ] Implement rate limiting
- [ ] Add monitoring and alerting
- [ ] Configure log aggregation
- [ ] Set up database backups
- [ ] Implement proper secret management
- [ ] Configure resource limits
- [ ] Add health check endpoints for all services
