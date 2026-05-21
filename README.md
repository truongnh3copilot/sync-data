# Salesforce ↔ PostgreSQL Data Sync System

A comprehensive, scalable system for synchronizing data from Salesforce to PostgreSQL with advanced features like configurable sync modes, automatic schema management, data masking, and detailed monitoring.

## 🎯 Features

### Core Sync Capabilities
- **Multiple Sync Modes**: Full, Delta (incremental), Near Real-time
- **Flexible Scheduling**: Cron-based job scheduling
- **Batch Processing**: Configurable batch sizes for optimal performance
- **Auto Schema Management**: Automatically creates tables and columns, migrates field types

### Advanced Configuration
- **Field Mapping**: Customize field mappings between Salesforce and PostgreSQL
- **Data Masking**: Built-in masking for sensitive fields (email, phone, custom patterns)
- **Delete Handling**: Control whether to delete records removed from Salesforce
- **Load Strategy**: Choose between truncate or append modes
- **Time Range Filtering**: Fetch data by date ranges (T0, T1, T7, Tn)

### Monitoring & Management
- **Job History**: Track all sync jobs with detailed metrics
- **Error Handling**: Auto-retry with exponential backoff
- **Comprehensive Logging**: Detailed logs for every sync operation
- **Admin Dashboard**: Web-based UI for configuration and monitoring

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Frontend (React)                     │
│          Admin Dashboard for Configuration &             │
│          Job Monitoring                                  │
└──────────────────────┬──────────────────────────────────┘
                       │ REST API
┌──────────────────────▼──────────────────────────────────┐
│              Spring Boot Backend                         │
├────────────────────────────────────────────────────────┤
│  API Layer       Service Layer      Repository Layer    │
│  Controllers  →  SyncEngine      →  Repositories        │
│                  SalesforceService    Database           │
│                  DataMasking                             │
│                  SchemaManager                           │
└──────────────────────┬──────────────────────────────────┘
                       │
          ┌────────────┴────────────┐
          ▼                         ▼
     Salesforce                  PostgreSQL
     (OAuth 2.0)               (JDBC)
```

## 📋 Project Structure

```
.
├── src/main/java/com/salesforce/sync/
│   ├── config/              # Configuration classes
│   ├── controller/          # REST API endpoints
│   ├── entity/              # JPA entities (SyncConfiguration, SyncJob)
│   ├── dto/                 # Data transfer objects
│   ├── repository/          # Database repositories
│   ├── service/             # Business logic
│   │   ├── SyncConfigService
│   │   ├── SyncJobService
│   │   ├── SyncEngineService    # Core sync logic
│   │   ├── SalesforceService    # SF integration
│   │   ├── DataMaskingService   # Data protection
│   │   └── SchemaManagerService # Schema automation
│   └── scheduler/           # Scheduled job execution
│
├── frontend/
│   ├── src/
│   │   ├── api/             # API client
│   │   ├── components/      # React components
│   │   ├── pages/           # Page components (Dashboard, Configs, Jobs)
│   │   └── App.jsx          # Main app component
│   ├── package.json
│   └── tailwind.config.js
│
└── pom.xml
```

## 🚀 Getting Started

### Prerequisites
- Java 17+
- Node.js 16+
- PostgreSQL 12+
- Maven 3.8+

### Backend Setup

1. **Clone and navigate:**
   ```bash
   cd /path/to/sync-data
   ```

2. **Configure application.yml:**
   ```yaml
   spring:
     datasource:
       url: jdbc:postgresql://localhost:5432/salesforce_sync
       username: postgres
       password: postgres
   
   salesforce:
     oauth:
       client-id: your_sf_client_id
       client-secret: your_sf_client_secret
   ```

3. **Build and run:**
   ```bash
   mvn clean install
   mvn spring-boot:run
   ```

   Backend will start on: `http://localhost:8080`

### Frontend Setup

1. **Navigate to frontend:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create .env file:**
   ```bash
   cp .env.example .env
   # Edit .env if needed
   ```

4. **Start development server:**
   ```bash
   npm start
   ```

   Dashboard will open at: `http://localhost:3000`

## 📡 API Endpoints

### Sync Configurations
- `POST /api/v1/sync-configs` - Create new configuration
- `GET /api/v1/sync-configs` - List all configurations (paginated)
- `GET /api/v1/sync-configs/{id}` - Get specific configuration
- `PUT /api/v1/sync-configs/{id}` - Update configuration
- `DELETE /api/v1/sync-configs/{id}` - Delete configuration
- `PUT /api/v1/sync-configs/{id}/enable` - Enable configuration
- `PUT /api/v1/sync-configs/{id}/disable` - Disable configuration

### Sync Jobs
- `POST /api/v1/sync-jobs/trigger/{configId}` - Trigger sync manually
- `GET /api/v1/sync-jobs` - List all jobs
- `GET /api/v1/sync-jobs/{jobId}` - Get specific job
- `GET /api/v1/sync-jobs/config/{configId}` - Get jobs for configuration
- `GET /api/v1/sync-jobs/latest/{configId}` - Get latest job for configuration

## ⚙️ Configuration Example

```json
{
  "name": "Account Sync",
  "description": "Sync Salesforce Accounts to PostgreSQL",
  "salesforceObject": "Account",
  "targetTable": "public.sf_accounts",
  "syncMode": "DELTA",
  "batchSize": 5000,
  "cronExpression": "0 0 * * * ?",
  "deleteDeletedRecords": true,
  "truncateBeforeLoad": false,
  "lastSyncDate": "T1",
  "fieldMapping": "{}",
  "maskingConfig": {
    "Email": {
      "type": "EMAIL_HASH"
    },
    "Phone": {
      "type": "PHONE_MASK"
    },
    "BillingCity": {
      "type": "HIDE"
    }
  }
}
```

## 🔐 Security Features

- **OAuth 2.0** for Salesforce authentication
- **Data Masking**: Hide/hash sensitive fields
- **Encrypted Storage**: Sensitive configuration encrypted in DB
- **Audit Logging**: Track configuration changes
- **CORS Support**: Configurable cross-origin access

## 📊 Database Schema

### sync_configurations
```sql
CREATE TABLE sync_configurations (
  id BIGINT PRIMARY KEY,
  name VARCHAR(255) UNIQUE,
  salesforce_object VARCHAR(255),
  target_table VARCHAR(255),
  sync_mode VARCHAR(50),
  batch_size INTEGER,
  cron_expression VARCHAR(255),
  field_mapping JSONB,
  masking_config JSONB,
  enabled BOOLEAN,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### sync_jobs
```sql
CREATE TABLE sync_jobs (
  id BIGINT PRIMARY KEY,
  config_id BIGINT,
  status VARCHAR(50),
  records_created BIGINT,
  records_updated BIGINT,
  records_deleted BIGINT,
  records_failed BIGINT,
  error_message TEXT,
  logs TEXT,
  started_at TIMESTAMP,
  finished_at TIMESTAMP,
  created_at TIMESTAMP
);
```

## 🧪 Data Masking Types

| Type | Description | Example |
|------|-------------|---------|
| HIDE | Replace with ***HIDDEN*** | User sensitive data |
| EMAIL_HASH | Mask email address | user***@domain.com |
| PHONE_MASK | Show last 4 digits | ****5678 |
| PARTIAL | Custom pattern masking | configurable start/end chars |
| HASH | SHA-256 hash value | SHA256:a1b2c3... |

## 📝 Cron Expression Guide

- `0 0 * * * ?` - Every day at midnight
- `0 */6 * * * ?` - Every 6 hours
- `0 0 0 * * ?` - Every Monday at midnight
- `0 0 */1 * * ?` - Every hour

## 🐛 Troubleshooting

### Connection Issues
- Verify Salesforce OAuth credentials
- Check PostgreSQL connection string
- Ensure firewall allows connections

### Sync Failures
- Check job logs in dashboard
- Verify field mappings
- Review masking configuration
- Check batch size isn't too large

### Performance Issues
- Reduce batch size
- Implement delta sync instead of full
- Check PostgreSQL indexes
- Monitor database resources

## 📚 Development

### Running Tests
```bash
mvn test
```

### Building for Production
```bash
mvn clean package -DskipTests
```

### Frontend Build
```bash
cd frontend
npm run build
```

## 🤝 Contributing

See CLAUDE.md for development guidelines and code standards.

## 📄 License

MIT License

## 📞 Support

For issues and feature requests, please use the GitHub issues page or contact the development team.

---

**Built with ❤️ for seamless Salesforce-PostgreSQL integration**
#   s y n c - d a t a  
 