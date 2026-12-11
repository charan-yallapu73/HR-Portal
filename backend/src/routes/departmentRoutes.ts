import { Router } from 'express';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getDesignations,
  createDesignation,
  updateDesignation,
  deleteDesignation,
  getHolidays,
  createHoliday,
  deleteHoliday,
} from '../controllers/departmentController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Departments
router.get('/departments', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getDepartments);
router.post('/departments', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createDepartment);
router.put('/departments/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), updateDepartment);
router.delete('/departments/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), deleteDepartment);

// Designations
router.get('/designations', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getDesignations);
router.post('/designations', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createDesignation);
router.put('/designations/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), updateDesignation);
router.delete('/designations/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), deleteDesignation);

// Holidays
router.get('/holidays', authenticate, getHolidays);
router.post('/holidays', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createHoliday);
router.delete('/holidays/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), deleteHoliday);

export default router;