import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import bcrypt from 'bcryptjs';
import { generateToken } from '../utils/auth';

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { employee: true },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId || undefined,
    });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        employee: user.employee
          ? {
              id: user.employee.id,
              employeeCode: user.employee.employeeCode,
              firstName: user.employee.firstName,
              lastName: user.employee.lastName,
              departmentId: user.employee.departmentId,
              designationId: user.employee.designationId,
            }
          : null,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, firstName, lastName, employeeCode } = req.body;

    // Check if user exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(400).json({ error: 'Email already registered' });
      return;
    }

    // If employeeCode provided, link to existing employee
    let employeeId: string | undefined;
    if (employeeCode) {
      const employee = await prisma.employee.findUnique({ where: { employeeCode } });
      if (!employee) {
        res.status(400).json({ error: 'Invalid employee code' });
        return;
      }
      // Check if employee already has a user account
      const existingUser = await prisma.user.findUnique({ where: { employeeId: employee.id } });
      if (existingUser) {
        res.status(400).json({ error: 'Employee already has a user account' });
        return;
      }
      employeeId = employee.id;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: employeeId ? 'EMPLOYEE' : 'SUPER_ADMIN',
        employeeId,
      },
    });

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId || undefined,
    });

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
};

export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    // This will be called with authenticated request
    const authReq = req as any;
    const user = authReq.user;

    if (!user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const fullUser = await prisma.user.findUnique({
      where: { id: user.userId },
      include: {
        employee: {
          include: {
            department: true,
            designation: true,
            reportingManager: {
              select: { id: true, firstName: true, lastName: true, employeeCode: true },
            },
            salaryStructure: true,
          },
        },
      },
    });

    if (!fullUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      user: {
        id: fullUser.id,
        email: fullUser.email,
        role: fullUser.role,
        employee: fullUser.employee,
      },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as any;
    const user = authReq.user;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Current and new password required' });
      return;
    }

    const fullUser = await prisma.user.findUnique({ where: { id: user.userId } });
    if (!fullUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const isValid = await bcrypt.compare(currentPassword, fullUser.passwordHash);
    if (!isValid) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.userId },
      data: { passwordHash },
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const authReq = req as any;
    const user = authReq.user;

    const token = generateToken({
      userId: user.userId,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId,
    });

    res.json({ token });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ error: 'Failed to refresh token' });
  }
};