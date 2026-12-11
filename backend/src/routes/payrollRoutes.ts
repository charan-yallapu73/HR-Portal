import { Router } from 'express';
import {
  getSalaryStructures,
  createSalaryStructure,
  updateSalaryStructure,
  deleteSalaryStructure,
  generatePayroll,
  getPayroll,
  getPayrollById,
  generatePayslip,
  downloadPayslip,
  getPayslipHistory,
  emailPayslip,
  getPayrollSummary,
} from '../controllers/payrollController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Salary Structures
router.get('/salary-structures', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), getSalaryStructures);
router.post('/salary-structures', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createSalaryStructure);
router.put('/salary-structures/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), updateSalaryStructure);
router.delete('/salary-structures/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), deleteSalaryStructure);

// Payroll
router.post('/generate', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), generatePayroll);
router.get('/', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getPayroll);
router.get('/summary', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), getPayrollSummary);
router.get('/:id', authenticate, getPayrollById);

// Payslips
router.post('/payslip/:payrollId', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), generatePayslip);
router.get('/payslip/:payrollId/download', authenticate, downloadPayslip);
router.post('/payslip/:payrollId/email', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), emailPayslip);
router.get('/payslips/history', authenticate, getPayslipHistory);

export default router;