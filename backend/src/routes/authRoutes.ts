import { Router } from 'express';
import { login, register, getProfile, changePassword, refreshToken } from '../controllers/authController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/login', login);
router.post('/register', register);
router.get('/profile', authenticate, getProfile);
router.post('/change-password', authenticate, changePassword);
router.post('/refresh', authenticate, refreshToken);

export default router;