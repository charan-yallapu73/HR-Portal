import { Router } from 'express';
import {
  markAttendance,
  checkIn,
  checkOut,
  getAttendance,
  getAttendanceCalendar,
  getDailyAttendanceReport,
  getMonthlyAttendanceReport,
  getShifts,
  createShift,
} from '../controllers/attendanceController';
import { authenticate, authorize, requireEmployee } from '../middleware/auth';

const router = Router();

// Employee self-service
router.post('/check-in', authenticate, requireEmployee, checkIn);
router.post('/check-out', authenticate, requireEmployee, checkOut);
router.get('/my-attendance', authenticate, requireEmployee, getAttendance);
router.get('/my-calendar', authenticate, requireEmployee, getAttendanceCalendar);

// Admin/HR/Manager routes
router.post('/', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), markAttendance);
router.get('/', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getAttendance);
router.get('/calendar/:employeeId', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getAttendanceCalendar);
router.get('/report/daily', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getDailyAttendanceReport);
router.get('/report/monthly', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getMonthlyAttendanceReport);

// Shifts
router.get('/shifts', authenticate, getShifts);
router.post('/shifts', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createShift);

export default router;