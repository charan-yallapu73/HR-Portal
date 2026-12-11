import { Router } from 'express';
import multer from 'multer';
import {
  createEmployee,
  getEmployees,
  getEmployeeById,
  updateEmployee,
  deleteEmployee,
  uploadDocument,
  getEmployeeDocuments,
  deleteDocument,
  getDashboardStats,
} from '../controllers/employeeController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/documents/',
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, JPG, PNG allowed.'));
    }
  },
});

// Dashboard stats - accessible by all authenticated users with appropriate roles
router.get('/dashboard', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getDashboardStats);

// Employee CRUD
router.post('/', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), createEmployee);
router.get('/', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'), getEmployees);
router.get('/:id', authenticate, getEmployeeById);
router.put('/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), updateEmployee);
router.delete('/:id', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), deleteEmployee);

// Document management
router.post('/:id/documents', authenticate, upload.single('file'), uploadDocument);
router.get('/:id/documents', authenticate, getEmployeeDocuments);
router.delete('/:id/documents/:docId', authenticate, authorize('SUPER_ADMIN', 'HR_ADMIN'), deleteDocument);

export default router;