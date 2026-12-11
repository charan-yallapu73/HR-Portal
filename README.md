# HR Portal - Comprehensive HR Management System

A full-stack HR management portal built with Next.js, Express, PostgreSQL, and Prisma ORM.

## 🚀 Features

### Core Modules
1. **Employee Management** - Complete employee lifecycle management
2. **Attendance Management** - Check-in/out, shifts, calendar, reports
3. **Leave Management** - Apply, approve, balance tracking, history
4. **Payroll Management** - Salary structures, payroll generation, deductions
5. **Payslip Generation** - Auto-generated PDF, download, email, history
6. **Employee Self-Service** - Profile, payslips, attendance, leave requests
7. **Admin Dashboard** - KPIs, charts, department-wise stats

### User Roles
- **Super Admin** - Full system access
- **HR Admin** - Employee, attendance, payroll, leave management
- **Manager** - Team attendance, team leave approvals
- **Employee** - Self-service portal

## 🛠 Tech Stack

### Frontend
- **Next.js 15** (App Router)
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **React Hook Form + Zod** for form validation
- **TanStack Query** for data fetching
- **Recharts** for dashboard charts
- **Lucide React** for icons
- **React Hot Toast** for notifications

### Backend
- **Node.js + Express** with TypeScript
- **Prisma ORM** with PostgreSQL
- **JWT Authentication** with Role-Based Access Control
- **PDFKit** for payslip generation
- **Multer** for file uploads
- **bcryptjs** for password hashing

### Database
- **PostgreSQL** with comprehensive schema
- **Prisma Migrations** for schema management

## 📋 Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

## 🚀 Quick Start

### 1. Clone and Setup

```bash
# Navigate to project directory
cd hr-portal

# Backend setup
cd backend
cp .env.example .env
# Edit .env with your database credentials

# Install backend dependencies
npm install

# Generate Prisma client
npm run prisma:generate

# Run database migrations
npm run prisma:migrate

# Seed the database with sample data
npm run prisma:seed

# Start backend server
npm run dev
```

### 2. Frontend Setup

```bash
# In a new terminal
cd frontend

# Install frontend dependencies
npm install

# Start frontend development server
npm run dev
```

### 3. Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001/api
- **API Health Check**: http://localhost:3001/health

## 🔐 Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@company.com | admin123 |
| HR Admin | hr@company.com | admin123 |
| HR Manager | priya.sharma@company.com | admin123 |
| Manager | manager@company.com | admin123 |
| CTO | rajesh.kumar@company.com | admin123 |
| Operations Manager | karan.gupta@company.com | admin123 |
| Employee | amit.patel@company.com | admin123 |
| Employee | sneha.singh@company.com | admin123 |
| Employee | vikram.mehta@company.com | admin123 |
| Employee | anjali.reddy@company.com | admin123 |

## 📁 Project Structure

```
hr-portal/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # Database schema
│   │   └── seed.ts            # Database seeding
│   ├── src/
│   │   ├── config/            # Configuration files
│   │   ├── controllers/       # Route controllers
│   │   ├── middleware/        # Express middleware
│   │   ├── routes/            # API routes
│   │   ├── utils/             # Utility functions
│   │   ├── app.ts             # Express app setup
│   │   └── server.ts          # Server entry point
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── app/               # Next.js App Router pages
│   │   ├── components/        # React components
│   │   ├── context/           # React context providers
│   │   ├── hooks/             # Custom React hooks
│   │   ├── lib/               # Library configurations
│   │   ├── types/             # TypeScript types
│   │   └── globals.css        # Global styles
│   ├── package.json
│   └── tsconfig.json
└── README.md
```

## 🔧 Environment Variables

### Backend (.env)

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/hr_portal"

# Server
PORT=3001
NODE_ENV=development

# JWT
JWT_SECRET="your-secret-key-min-32-chars"
JWT_EXPIRES_IN="7d"

# File Storage
STORAGE_PROVIDER="local"

# Email (for production)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER=""
SMTP_PASS=""
EMAIL_FROM="HR Portal <noreply@company.com>"

# Frontend URL
FRONTEND_URL="http://localhost:3000"
```

### Frontend (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

## 📚 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get current user profile
- `POST /api/auth/change-password` - Change password
- `POST /api/auth/refresh` - Refresh access token

### Employees
- `GET /api/employees` - List employees (paginated, searchable)
- `POST /api/employees` - Create employee
- `GET /api/employees/:id` - Get employee details
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Terminate employee
- `GET /api/employees/dashboard` - Dashboard statistics
- `POST /api/employees/:id/documents` - Upload document
- `GET /api/employees/:id/documents` - Get employee documents

### Attendance
- `POST /api/attendance/check-in` - Employee check-in
- `POST /api/attendance/check-out` - Employee check-out
- `GET /api/attendance/my-attendance` - Get my attendance
- `GET /api/attendance/my-calendar` - Get attendance calendar
- `POST /api/attendance` - Mark attendance (admin)
- `GET /api/attendance/report/daily` - Daily attendance report
- `GET /api/attendance/report/monthly` - Monthly attendance report

### Leave
- `POST /api/leave` - Apply for leave
- `GET /api/leave/my-requests` - Get my leave requests
- `GET /api/leave/my-balance` - Get leave balance
- `GET /api/leave/types` - Get leave types
- `POST /api/leave/:id/approve` - Approve leave request
- `POST /api/leave/:id/reject` - Reject leave request
- `POST /api/leave/:id/cancel` - Cancel leave request

### Payroll
- `GET /api/payroll/salary-structures` - Get salary structures
- `POST /api/payroll/salary-structures` - Create salary structure
- `POST /api/payroll/generate` - Generate payroll
- `GET /api/payroll` - Get payroll records
- `GET /api/payroll/summary` - Get payroll summary
- `POST /api/payroll/payslip/:payrollId` - Generate payslip
- `GET /api/payroll/payslip/:payrollId/download` - Download payslip
- `POST /api/payroll/payslip/:payrollId/email` - Email payslip

### Departments & Designations
- `GET /api/departments` - List departments
- `POST /api/departments` - Create department
- `GET /api/designations` - List designations
- `POST /api/designations` - Create designation
- `GET /api/holidays` - List holidays
- `POST /api/holidays` - Create holiday

## 🗄 Database Schema

Key models:
- **User** - Authentication and roles
- **Employee** - Employee information
- **Department** - Company departments
- **Designation** - Job titles
- **Attendance** - Daily attendance records
- **Shift** - Work shifts
- **Holiday** - Company holidays
- **LeaveTypeConfig** - Leave type definitions
- **LeaveBalance** - Employee leave balances
- **LeaveRequest** - Leave applications
- **SalaryStructure** - Salary component definitions
- **Payroll** - Monthly payroll records
- **Payslip** - Generated payslips
- **EmployeeDocument** - Employee document storage

## 🚀 Production Deployment

### Backend
1. Set `NODE_ENV=production`
2. Use strong `JWT_SECRET`
3. Configure PostgreSQL connection
4. Set up file storage (AWS S3 / Azure Blob)
5. Configure SMTP for emails
6. Run `npm run build && npm start`

### Frontend
1. Set `NEXT_PUBLIC_API_URL` to production API
2. Run `npm run build && npm start`

### Database
1. Run `npx prisma migrate deploy` on production database
2. Seed initial data if needed

## 🔮 Phase 2 Features (Planned)

- Mobile App (Android/iOS)
- Biometric Integration
- GPS Attendance
- Face Recognition Attendance
- Advanced Shift Management
- Recruitment Module
- Performance Reviews (KRA/KPI)
- Training Management
- Asset Tracking
- Employee Exit Management
- Tax Declaration Module
- Full HRMS Suite

## 📝 License

This project is licensed under the MIT License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📞 Support

For queries and support, please contact the development team.

---

**Built with ❤️ for modern HR management**