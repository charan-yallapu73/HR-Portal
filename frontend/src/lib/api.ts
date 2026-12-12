import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/auth/refresh`, {}, {
            headers: { Authorization: `Bearer ${refreshToken}` },
          });
          const { token } = response.data;
          localStorage.setItem('token', token);
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${token}`;
          }
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// API helper functions
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  register: (data: { email: string; password: string; firstName: string; lastName: string; employeeCode?: string }) =>
    api.post('/auth/register', data),
  getProfile: () => api.get('/auth/profile'),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }),
};

export const employeeApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string; departmentId?: string; designationId?: string; status?: string }) =>
    api.get('/employees', { params }),
  getById: (id: string) => api.get(`/employees/${id}`),
  create: (data: any) => api.post('/employees', data),
  update: (id: string, data: any) => api.put(`/employees/${id}`, data),
  delete: (id: string) => api.delete(`/employees/${id}`),
  getDashboardStats: () => api.get('/employees/dashboard'),
  uploadDocument: (id: string, file: File, documentType: string) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);
    return api.post(`/employees/${id}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getDocuments: (id: string) => api.get(`/employees/${id}/documents`),
  deleteDocument: (id: string, docId: string) => api.delete(`/employees/${id}/documents/${docId}`),
};

export const attendanceApi = {
  checkIn: () => api.post('/attendance/check-in'),
  checkOut: () => api.post('/attendance/check-out'),
  getMyAttendance: (params?: { startDate?: string; endDate?: string; page?: number; limit?: number }) =>
    api.get('/attendance/my-attendance', { params }),
  getMyCalendar: (params?: { year?: number; month?: number }) =>
    api.get('/attendance/my-calendar', { params }),
  markAttendance: (data: any) => api.post('/attendance', data),
  getAll: (params?: { employeeId?: string; startDate?: string; endDate?: string; page?: number; limit?: number }) =>
    api.get('/attendance', { params }),
  getCalendar: (employeeId: string, params?: { year?: number; month?: number }) =>
    api.get(`/attendance/calendar/${employeeId}`, { params }),
  getDailyReport: (date?: string) => api.get('/attendance/report/daily', { params: { date } }),
  getMonthlyReport: (params?: { year?: number; month?: number; departmentId?: string }) =>
    api.get('/attendance/report/monthly', { params }),
  getShifts: () => api.get('/attendance/shifts'),
  createShift: (data: any) => api.post('/attendance/shifts', data),
};

export const leaveApi = {
  apply: (data: { leaveType: string; startDate: string; endDate: string; reason: string }) =>
    api.post('/leave', data),
  getMyRequests: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get('/leave/my-requests', { params }),
  getMyBalance: () => api.get('/leave/my-balance'),
  getTypes: () => api.get('/leave/types'),
  getAll: (params?: { employeeId?: string; status?: string; page?: number; limit?: number }) =>
    api.get('/leave', { params }),
  getById: (id: string) => api.get(`/leave/${id}`),
  approve: (id: string) => api.post(`/leave/${id}/approve`),
  reject: (id: string, rejectionReason: string) => api.post(`/leave/${id}/reject`, { rejectionReason }),
  cancel: (id: string) => api.post(`/leave/${id}/cancel`),
  createType: (data: { name: string; description?: string; maxDays: number; isCarryForward?: boolean }) =>
    api.post('/leave/types', data),
  initializeBalances: (year?: number) => api.post('/leave/initialize-balances', { year }),
};

export const payrollApi = {
  getSalaryStructures: () => api.get('/payroll/salary-structures'),
  createSalaryStructure: (data: any) => api.post('/payroll/salary-structures', data),
  updateSalaryStructure: (id: string, data: any) => api.put(`/payroll/salary-structures/${id}`, data),
  deleteSalaryStructure: (id: string) => api.delete(`/payroll/salary-structures/${id}`),
  generatePayroll: (data: { month: number; year: number; employeeIds?: string[] }) =>
    api.post('/payroll/generate', data),
  getAll: (params?: { month?: number; year?: number; employeeId?: string; page?: number; limit?: number }) =>
    api.get('/payroll', { params }),
  getById: (id: string) => api.get(`/payroll/${id}`),
  getSummary: (params?: { month?: number; year?: number }) =>
    api.get('/payroll/summary', { params }),
  generatePayslip: (payrollId: string) => api.post(`/payroll/payslip/${payrollId}`),
  downloadPayslip: (payrollId: string) =>
    api.get(`/payroll/payslip/${payrollId}/download`, { responseType: 'blob' }),
  emailPayslip: (payrollId: string) => api.post(`/payroll/payslip/${payrollId}/email`),
  getPayslipHistory: (params?: { employeeId?: string }) =>
    api.get('/payroll/payslips/history', { params }),
};

export const departmentApi = {
  getDepartments: () => api.get('/departments'),
  createDepartment: (data: { name: string; description?: string }) => api.post('/departments', data),
  updateDepartment: (id: string, data: { name: string; description?: string }) => api.put(`/departments/${id}`, data),
  deleteDepartment: (id: string) => api.delete(`/departments/${id}`),
  getDesignations: () => api.get('/designations'),
  createDesignation: (data: { name: string; description?: string }) => api.post('/designations', data),
  updateDesignation: (id: string, data: { name: string; description?: string }) => api.put(`/designations/${id}`, data),
  deleteDesignation: (id: string) => api.delete(`/designations/${id}`),
  getHolidays: (year?: number) => api.get('/holidays', { params: { year } }),
  createHoliday: (data: { name: string; date: string; isRecurring?: boolean }) => api.post('/holidays', data),
  deleteHoliday: (id: string) => api.delete(`/holidays/${id}`),
};