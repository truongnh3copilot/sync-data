# Salesforce ↔ PostgreSQL Data Sync - Codebase Documentation

## Project Overview
A comprehensive Spring Boot + React application for synchronizing data from Salesforce to PostgreSQL with advanced features including:
- Multiple sync modes (Full, Delta, Near Real-time)
- Automatic schema management
- Data masking for sensitive fields
- Configurable scheduling via cron expressions
- Complete audit logging and monitoring

## Architecture

### Backend (Spring Boot)
**Framework Stack:**
- Spring Boot 3.2.0
- Spring Data JPA
- PostgreSQL JDBC Driver
- Spring Quartz for scheduling
- OAuth 2.0 for Salesforce

**Key Components:**
1. **Controllers** (`src/main/java/controller/`)
   - `SyncConfigController`: CRUD for sync configurations
   - `SyncJobController`: Manage and trigger sync jobs

2. **Services** (`src/main/java/service/`)
   - `SyncConfigService`: Configuration business logic
   - `SyncJobService`: Job orchestration
   - `SyncEngineService`: Core sync execution logic
   - `SalesforceService`: Salesforce API integration
   - `DataMaskingService`: Field-level data masking
   - `SchemaManagerService`: Automatic schema creation/modification

3. **Entities** (`src/main/java/entity/`)
   - `SyncConfiguration`: Configuration records
   - `SyncJob`: Job execution history

4. **Repositories** (`src/main/java/repository/`)
   - Spring Data JPA repositories for data access

### Frontend (React + Tailwind)
**Technology Stack:**
- React 18.2
- React Router for navigation
- Axios for API calls
- Tailwind CSS for styling
- Lucide React for icons

**Pages:**
1. **Dashboard** (`/`)
   - Overview metrics (total configs, jobs, success rate)
   - Recent job history
   - System health status

2. **Configurations** (`/configs`)
   - List all sync configurations
   - Create/edit/delete configurations
   - Enable/disable configurations
   - Configure sync parameters (mode, schedule, masking)

3. **Jobs** (`/jobs`)
   - View all sync job history
   - Filter by configuration
   - See detailed logs and error messages
   - Job status and metrics

## Key Features Implementation

### 1. Sync Modes

**FULL Sync:**
- Fetches all records from Salesforce
- Rebuilds entire target table
- Use case: Initial migration, data validation

**DELTA Sync:**
- Fetches only modified records (via LastModifiedDate)
- Incremental updates to target table
- Configurable time range (T0, T1, T7, Tn)
- Most efficient for ongoing synchronization

**NEAR_REAL_TIME:**
- Placeholder for future implementation
- Would use Salesforce CDC (Change Data Capture)
- Streaming API for real-time updates

### 2. Automatic Schema Management

**Schema Manager Service:**
- Checks if target table exists
- Auto-creates table with base schema (id, salesforce_id, data, timestamps)
- Auto-adds missing columns when needed
- Supports type migration for existing columns
- Creates indexes for performance

**Data Storage:**
- Uses JSONB column to store flexible record data
- Allows handling of varying Salesforce object structures
- Efficient querying with PostgreSQL JSON operators

### 3. Data Masking

**Masking Types:**
```javascript
{
  "Email": {"type": "EMAIL_HASH"},           // user****@domain.com
  "Phone": {"type": "PHONE_MASK"},           // ****1234
  "SSN": {"type": "HIDE"},                   // ***HIDDEN***
  "Name": {"type": "PARTIAL", "startChars": 2, "endChars": 1},
  "Token": {"type": "HASH"}                  // SHA256:a1b2c3...
}
```

**Implementation:**
- Applied during transform phase
- Transparent to users
- Configurable per field
- Supports multiple masking strategies

### 4. Error Handling & Retry Logic

**Retry Strategy:**
- Exponential backoff: 2s, 4s, 8s, 16s (max 4 retries)
- Handles temporary failures gracefully
- Failed records logged for analysis
- Supports partial success scenarios

**Job Status Tracking:**
```
PENDING → RUNNING → SUCCESS/FAILED/PARTIAL_SUCCESS
```

### 5. Scheduling

**Cron-based Scheduling:**
- Stored in configuration
- Examples:
  - `0 0 * * * ?` - Daily at midnight
  - `0 */6 * * * ?` - Every 6 hours
  - `0 0 0 * * MON` - Weekly on Monday
  
**Job Execution:**
- Async execution (runs in background thread)
- Prevents blocking API calls
- Real-time progress tracking via API

## Database Schema

### Configuration Tables
```
sync_configurations
├── id (BIGINT PK)
├── name (VARCHAR UNIQUE)
├── description
├── salesforce_object
├── target_table
├── sync_mode (ENUM)
├── batch_size
├── cron_expression
├── field_mapping (JSONB)
├── masking_config (JSONB)
├── enabled (BOOLEAN)
├── created_at
└── updated_at

sync_jobs
├── id (BIGINT PK)
├── config_id (FK)
├── status (ENUM)
├── records_created
├── records_updated
├── records_deleted
├── records_failed
├── error_message
├── logs
├── started_at
├── finished_at
└── created_at
```

### Dynamic Tables
Each sync creates a target PostgreSQL table:
```
target_table (specified by user)
├── id (VARCHAR PK)
├── salesforce_id (VARCHAR UNIQUE)
├── data (JSONB) - actual record data
├── created_at
└── updated_at
```

## API Response Format

### Success Response
```json
{
  "id": 1,
  "name": "Account Sync",
  "status": "ACTIVE",
  "syncMode": "DELTA",
  "enabled": true
}
```

### Error Response
```json
{
  "error": "Configuration not found",
  "message": "No configuration with ID 999"
}
```

### Job Response
```json
{
  "id": 1,
  "configId": 1,
  "configName": "Account Sync",
  "status": "SUCCESS",
  "recordsCreated": 100,
  "recordsUpdated": 50,
  "recordsDeleted": 5,
  "recordsFailed": 0,
  "durationSeconds": 45,
  "logs": "[timestamp] Starting sync...\n..."
}
```

## Configuration Parameters

### Required
- `name`: Unique configuration name
- `salesforceObject`: Salesforce object name (Account, Contact, etc.)
- `targetTable`: PostgreSQL table name
- `syncMode`: FULL, DELTA, or NEAR_REAL_TIME
- `cronExpression`: Valid cron expression

### Optional
- `description`: Configuration description
- `batchSize`: Records per batch (default: 10000)
- `deleteDeletedRecords`: Delete SF-removed records (default: false)
- `truncateBeforeLoad`: Truncate table before loading (default: false)
- `lastSyncDate`: Time range filter (T0, T1, T7, Tn)
- `fieldMapping`: Field mapping configuration
- `maskingConfig`: Data masking rules

## Development Guidelines

### Code Style
- Follow Spring Boot conventions
- Use meaningful variable names
- Add logging with SLF4J
- Write unit tests for services
- Use DTOs for API responses

### Adding New Features

**To add a new sync mode:**
1. Update `SyncConfiguration.SyncMode` enum
2. Implement logic in `SyncEngineService`
3. Update configuration form in React

**To add a new masking type:**
1. Add type to masking configuration format
2. Implement in `DataMaskingService.applyMaskingRule()`
3. Document in README

**To add a new API endpoint:**
1. Create method in appropriate controller
2. Create corresponding service method
3. Add API client method in frontend
4. Update frontend component to use new endpoint

### Testing
```bash
# Run tests
mvn test

# Run frontend tests
cd frontend && npm test
```

### Building for Production
```bash
# Backend
mvn clean package -DskipTests

# Frontend
cd frontend && npm run build
```

## Environment Variables

### Backend (.env or application.yml)
```
SALESFORCE_CLIENT_ID=your_salesforce_client_id
SALESFORCE_CLIENT_SECRET=your_salesforce_client_secret
SALESFORCE_INSTANCE_URL=https://tcbs--uat.sandbox.my.salesforce.com
DATABASE_URL=jdbc:postgresql://localhost:5432/salesforce_sync
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=postgres
```

### Frontend (.env)
```
REACT_APP_API_URL=http://localhost:8080/api
```

## Performance Considerations

1. **Batch Processing**: Adjust batch size based on record complexity
2. **Indexes**: Ensure PostgreSQL has indexes on frequently queried columns
3. **Connection Pooling**: Spring uses HikariCP (default pool size: 10)
4. **Async Execution**: Sync jobs run asynchronously to prevent API blocking
5. **JSONB Performance**: Use PostgreSQL operators for JSON queries

## Security Best Practices

1. **OAuth 2.0**: Salesforce credentials never stored in code
2. **HTTPS**: Use HTTPS in production
3. **API Keys**: Store in environment variables
4. **Data Masking**: Protect sensitive PII data
5. **SQL Injection**: Use parameterized queries (Spring Data JPA)
6. **CORS**: Configure appropriately for production

## Monitoring

### Logs Location
- Backend: `logs/sync.log` (rotated daily, keep 30 days)
- Frontend: Browser console

### Key Metrics to Monitor
- Job success rate
- Average sync duration
- Records processed
- Failed records
- API response time

## Known Limitations & TODOs

- [ ] Salesforce OAuth implementation (currently placeholder)
- [ ] Near Real-time sync implementation
- [ ] Advanced scheduling (beyond cron)
- [ ] Bulk API 2.0 support for large datasets
- [ ] Webhook notifications for job completion
- [ ] Email alerts for failures
- [ ] Data validation rules engine
- [ ] Conflict resolution strategies

## Future Enhancements

1. **Multi-Org Support**: Sync from multiple Salesforce orgs
2. **Transformation Rules**: Custom data transformation logic
3. **Real-time Sync**: CDC/Streaming API integration
4. **Audit Trail**: Complete change tracking
5. **Rollback Capability**: Undo sync operations
6. **Performance Analytics**: Detailed sync performance metrics
7. **Custom Validators**: Pluggable validation framework
8. **GraphQL API**: Alternative to REST API

---

**Last Updated**: 2026-05-21
**Maintainer**: Development Team
