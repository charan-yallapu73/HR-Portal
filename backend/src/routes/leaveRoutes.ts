import { Router } from 'express';
import {
  applyLeave,
  getLeaveRequests,
  getLeaveRequestById,
  approveLeave,
  rejectLeave,
  cancelLeave,
  getLeaveBalance,
  getLeaveTypes,
  createLeaveType,
  initializeLeaveBalances,
} from '../controllers/leaveController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Employee self-service
router.post('/', authenticate, applyLeave);
router.get('/my-requests', authenticate, getLeaveRequests);
router.get('/my-balance', authenticate, getLeaveBalance);
router.get('/types', authenticate, getLeaveTypes);
router.get('/:id', authenticate, getLeaveRequestById);
router.post('/:id/cancel', authenticate, cancelLeave);

// Approval routes (HR/Admin/Manager)
router.get('/', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getLeaveRequests);
router.post('/:id/approve', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), approveLeave);
router.post('/:id/reject', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), rejectLeave);

// Admin only
router.post('/types', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createLeaveType);
router.post('/initialize-balances', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), initializeLeaveBalances);

export default router;