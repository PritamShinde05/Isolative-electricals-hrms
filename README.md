# Isolative HRMS

An enterprise-style Human Resource Management System for **Isolative Electrical Pvt. Ltd.** The application brings core HR workflows into one web platform, with a Spring Boot REST API, a React and TypeScript frontend, and a MySQL database.

## Features

- **Employee management:** employee profiles, contact and education details, work experience, employee lifecycle history, and organizational assignments.
- **Recruitment:** job openings, candidate records, applications, interview scheduling, and interview feedback.
- **Onboarding:** onboarding workflows and employee handoff.
- **Attendance and shifts:** attendance records, correction workflows, shift management, and attendance views.
- **Biometric attendance:** biometric device management and event synchronization through a simulated device adapter. Physical biometric hardware integration is not included by the simulator itself.
- **Leave management:** leave types and policies, leave balances, requests, approvals, and rejections.
- **Payroll:** salary structures, payroll processing, statutory deduction configuration, and payslip generation.
- **Employee and manager self-service:** dedicated self-service views for employees and managers.
- **Performance management:** employee performance-related records and workflows.
- **Documents and announcements:** document upload/download, announcements, and notifications.
- **Reports and auditability:** dashboards, operational reports, and audit logs.
- **Access control:** role-based access and permission-aware application workflows.

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot 3.4.3, Spring Web, Spring Security, Spring Data JPA, Hibernate |
| Authentication | JWT (JJWT), BCrypt password hashing |
| Database | MySQL 8, Flyway database migrations |
| Frontend | React 19, TypeScript, Vite, React Router |
| API integration | Axios |
| UI and charts | Tailwind CSS, Lucide React, Recharts, Motion |
| Reporting and files | OpenPDF, Apache Commons CSV |
| Build and testing | Maven, JUnit, Spring Boot Test, Spring Security Test, H2 |

## Application Architecture

The backend follows a layered, feature-oriented structure:

```text
frontend/                  React + TypeScript application
backend/
  src/main/java/           Spring Boot application
    .../controller         REST API endpoints
    .../service            Business logic
    .../repository         Spring Data JPA repositories
    .../security           JWT and Spring Security configuration
  src/main/resources/
    application.properties
    db/migration/          Flyway SQL migrations
```

Requests from the frontend are sent to the backend through Axios. The backend validates and authorizes requests, applies business rules in service classes, and uses Spring Data JPA/Hibernate to access MySQL. Flyway manages database schema changes through versioned SQL migration files.

## User Roles

The initial role and permission data is defined in the Flyway seed migration. The application includes these roles:

- **Super Admin** — system administration, user provisioning, security configuration, and audit visibility.
- **HR Manager** — employee lifecycle, departments, recruitment, onboarding, attendance, leave, and HR operations.
- **Department Manager** — team-related employee, attendance, and leave workflows.
- **Finance Officer** — payroll processing, approvals, and payslip-related operations.
- **Employee** — personal profile, attendance, leave requests, payslips, and personal documents.
- **Recruiter** — job openings, candidate pipeline, interviews, and onboarding handoff.

Permissions are assigned to roles in the database. Access is enforced by the backend; frontend route restrictions are an additional user-interface control, not a replacement for server-side authorization.

## Prerequisites

Install the following before running the project:

- Java Development Kit (JDK) 21
- Apache Maven 3.9 or later
- Node.js compatible with Vite 8 (Node.js 20.19+ or 22.12+)
- npm
- MySQL 8
- Git

## Getting Started

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd isolative-hrms
```

Replace the placeholder with the repository URL after publishing the project.

### 2. Configure MySQL

Start MySQL and create the application database:

```sql
CREATE DATABASE isolative_hrms_db;
```

Create a dedicated database user and grant it access to this database, or use an existing local development account. The configured database account must have permission to create and alter tables because Flyway applies the schema migrations during startup.

### 3. Configure backend environment

The repository contains `.env.example` as a reference for the required configuration. Spring Boot does **not** automatically load a root `.env` file. Supply these values through your operating system, IDE run configuration, or `application-local.properties`:

| Variable | Purpose | Example for local development |
|---|---|---|
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_NAME` | Database name | `isolative_hrms_db` |
| `DB_USERNAME` | Database username | Your local MySQL user |
| `DB_PASSWORD` | Database password | Your local MySQL password |
| `JWT_SECRET` | Secret used to sign JWTs | A securely generated secret of at least 32 characters |
| `JWT_EXPIRATION` | Token lifetime in milliseconds | `86400000` (24 hours) |
| `FRONTEND_URL` | Allowed frontend origin | `http://localhost:3000` |
| `DOCUMENT_STORAGE_PATH` | Local storage for uploaded documents and generated files | `./hrms-storage` |
| `APP_TIMEZONE` | Application timezone | `Asia/Kolkata` |

For local development, you can create or update `backend/src/main/resources/application-local.properties` with your own database username and password. Keep this file local and never commit credentials or production secrets. The project `.gitignore` excludes this file.

Generate a unique, strong JWT secret for your environment. Do not use the example placeholder or commit a real secret to source control.

### 4. Run the backend

Open a terminal in the `backend` directory:

```bash
cd backend
mvn clean spring-boot:run
```

The Spring Boot API starts on:

```text
http://localhost:8080
```

On startup, Flyway runs the versioned SQL migrations from `backend/src/main/resources/db/migration`. Hibernate validates the mapped schema against the database.

### 5. Run the frontend

Open a second terminal in the `frontend` directory:

```bash
cd frontend
npm install
npm run dev
```

Open the application at:

```text
http://localhost:3000
```

The Vite development server proxies `/api` requests to the backend at `http://localhost:8080` by default. If your backend runs elsewhere, set `VITE_PROXY_TARGET` accordingly. `VITE_API_BASE_URL` defaults to `/api`.

### 6. Initial application setup

When the database has been initialized and both services are running, open the frontend. If the system has not yet been initialized, the application directs you to the setup wizard. Complete the initial setup to provision the first administrator, then sign in and configure users, roles, departments, and other organization data as required.

Do not publish or share initial administrator credentials. Use the setup process in your own local environment.

## Running Tests and Checks

### Backend tests

From the `backend` directory:

```bash
mvn test
```

The backend test source includes coverage for:

- End-to-end HR workflow integration.
- Role-based access-control integration scenarios.
- Payroll and security unit tests.

The test dependencies include H2 for database-backed tests. Run the command locally to verify the current test results.

### Frontend type check

From the `frontend` directory:

```bash
npm run lint
```

### Frontend production build

```bash
npm run build
```

The generated frontend build is written to `frontend/dist/`.

## API Overview

The backend exposes REST endpoints under `/api`. Main resource groups include:

| Resource | Base path |
|---|---|
| Authentication | `/api/auth` |
| Initial setup | `/api/setup` |
| Employees | `/api/employees` |
| Departments | `/api/departments` |
| Designations | `/api/designations` |
| Recruitment and candidates | `/api` |
| Onboarding | `/api/onboarding` |
| Attendance | `/api/attendance` |
| Biometric | `/api/biometric` |
| Leave | `/api/leaves` |
| Payroll | `/api/payroll` |
| Performance | `/api/performance` |
| Documents | `/api/documents` |
| Reports | `/api/reports` |
| Dashboard | `/api/dashboard` |
| User administration | `/api/users` |
| Audit logs | `/api/audit-logs` |

For request payloads, query parameters, and authorization requirements, refer to the corresponding controller classes in `backend/src/main/java/com/isolative/hrms/`.

## Security and Configuration Notes

- Authentication uses JWT tokens and stateless Spring Security configuration.
- Passwords are stored using BCrypt password hashing.
- Backend endpoints enforce role/permission checks. Do not rely only on frontend route guards.
- Configure a strong, unique JWT signing secret for every environment.
- Keep database passwords, JWT secrets, uploaded employee documents, and generated payslips out of Git.
- The default document storage directory is `hrms-storage/`; configure a persistent, access-controlled location for deployments.
- Review CORS origins, database permissions, file storage permissions, HTTPS termination, backups, and secret management before deploying beyond local development.

## Project Structure

```text
isolative-hrms/
├── backend/
│   ├── src/main/java/com/isolative/hrms/
│   │   ├── announcement/
│   │   ├── attendance/
│   │   ├── audit/
│   │   ├── auth/
│   │   ├── biometric/
│   │   ├── department/
│   │   ├── designation/
│   │   ├── document/
│   │   ├── employee/
│   │   ├── leave/
│   │   ├── notification/
│   │   ├── onboarding/
│   │   ├── payroll/
│   │   ├── performance/
│   │   ├── recruitment/
│   │   ├── report/
│   │   ├── role/
│   │   ├── security/
│   │   ├── shift/
│   │   └── user/
│   ├── src/main/resources/
│   │   └── db/migration/
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   ├── package.json
│   └── vite.config.ts
├── .env.example
└── README.md
```

## Notes

- Biometric events can be exercised using the included simulated biometric adapter. A physical device requires a compatible adapter/integration and its own configuration.
- This repository provides a local-development setup. Production deployment requires environment-specific configuration, secure secret handling, persistent storage, HTTPS, monitoring, and operational backups.

## License

No license file is included in this repository. Add a `LICENSE` file before distributing or reusing the project under an open-source license.
