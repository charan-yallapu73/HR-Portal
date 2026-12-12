export interface User {
  id: string;
  email: string;
  role: UserRole;
  employee?: Employee;
}

export type UserRole = 'SUPER_ADMIN' | 'HR_ADMIN' | 'MANAGER' | 'EMPLOYEE';

export interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  address?: string;
  dateOfBirth?: string;
  joiningDate: string;
  departmentId: string;
  department?: Department;
  designationId: string;
  designation?: Designation;
  reportingManagerId?: string;
  reportingManager?: Employee;
  salaryStructureId?: string;
  salaryStructure?: SalaryStructure;
  employmentStatus: EmploymentStatus;
  documents?: EmployeeDocument[];
  user?: User;
}

export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'TERMINATED' | 'PROBATION';

export interface Department {
  id: string;
  name: string;
  description?: string;
  _count?: { employees: number };
}

export interface Designation {
  id: string;
  name: string;
  description?: string;
  _count?: { employees: number };
}

export interface EmployeeDocument {
  id: string;
  employeeId: string;
  documentType: DocumentType;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: string;
}

export type DocumentType = 'AADHAAR' | 'PAN' | 'OFFER_LETTER' | 'CERTIFICATE' | 'OTHER';

export interface Attendance {
  id: string;
  employeeId: string;
  employee?: Employee;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  status: AttendanceStatus;
  shiftId?: string;
  shift?: Shift;
  lateMinutes: number;
  isHalfDay: boolean;
  notes?: string;
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' | 'HOLIDAY';

export interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  description?: string;
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  isRecurring: boolean;
}

export interface LeaveTypeConfig {
  id: string;
  name: LeaveType;
  description?: string;
  maxDays: number;
  isCarryForward: boolean;
}

export type LeaveType = 'CASUAL' | 'SICK' | 'EARNED' | 'LOP';

export interface LeaveBalance {
  id: string;
  employeeId: string;
  leaveType: LeaveType;
  totalDays: number;
  usedDays: number;
  pendingDays: number;
  year: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employee?: Employee;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  approvedById?: string;
  approvedBy?: Employee;
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface SalaryStructure {
  id: string;
  name: string;
  basicSalary: number;
  hra: number;
  specialAllowance: number;
  travelAllowance: number;
  pf: number;
  esi: number;
  professionalTax: number;
  loanDeduction: number;
  isActive: boolean;
}

export interface Payroll {
  id: string;
  employeeId: string;
  employee?: Employee;
  salaryStructureId: string;
  salaryStructure?: SalaryStructure;
  month: number;
  year: number;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  lateDeductions: number;
  leaveDeductions: number;
  basicEarnings: number;
  hraEarnings: number;
  specialAllowanceEarnings: number;
  travelAllowanceEarnings: number;
  bonusIncentives: number;
  grossEarnings: number;
  pfDeduction: number;
  esiDeduction: number;
  professionalTaxDeduction: number;
  loanDeductionAmount: number;
  totalDeductions: number;
  netPay: number;
  status: PayrollStatus;
  processedAt?: string;
}

export type PayrollStatus = 'DRAFT' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface Payslip {
  id: string;
  employeeId: string;
  payrollId: string;
  payroll?: Payroll;
  pdfUrl?: string;
  isEmailed: boolean;
  emailedAt?: string;
  generatedAt: string;
}

export interface DashboardStats {
  kpis: {
    totalEmployees: number;
    presentToday: number;
    absentToday: number;
    onLeaveToday: number;
    upcomingBirthdays: number;
    payrollStatus: Record<string, number>;
  };
  charts: {
    departmentWiseEmployees: { department: string; count: number }[];
    attendanceTrends: Record<string, number>;
    payrollSummary: {
      totalNetPay: number;
      totalGrossEarnings: number;
      totalDeductions: number;
    };
  };
  upcomingBirthdays: { id: string; firstName: string; lastName: string; dateOfBirth: string; employeeCode: string }[];
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}