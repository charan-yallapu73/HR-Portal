import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { generateEmployeeCode } from '../utils/helpers';
import { AuthenticatedRequest } from '../middleware/auth';
import bcrypt from 'bcryptjs';
import { generateToken } from '../utils/auth';

export const createEmployee = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      firstName,
      lastName,
      email,
      mobile,
      address,
      dateOfBirth,
      joiningDate,
      departmentId,
      designationId,
      reportingManagerId,
      salaryStructureId,
      password,
    } = req.body;

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      res.status(400).json({ error: 'Email already exists' });
      return;
    }

    const employeeCode = await generateEmployeeCode();

    // Hash password
    const passwordHash = await bcrypt.hash(password || 'Welcome@123', 10);

    // Create employee and user in transaction
    const result = await prisma.$transaction(async (tx) => {
      const employee = await tx.employee.create({
        data: {
          employeeCode,
          firstName,
          lastName,
          email,
          mobile,
          address,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
          joiningDate: new Date(joiningDate),
          departmentId,
          designationId,
          reportingManagerId,
          salaryStructureId,
          employmentStatus: 'PROBATION',
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: 'EMPLOYEE',
          employeeId: employee.id,
        },
      });

      // Create default leave balances for the current year
      const currentYear = new Date().getFullYear();
      const leaveTypes = await tx.leaveTypeConfig.findMany();

      for (const lt of leaveTypes) {
        await tx.leaveBalance.create({
          data: {
            employeeId: employee.id,
            leaveType: lt.name,
            totalDays: lt.maxDays,
            usedDays: 0,
            pendingDays: 0,
            year: currentYear,
          },
        });
      }

      return { employee, user };
    });

    res.status(201).json({
      message: 'Employee created successfully',
      employee: result.employee,
    });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ error: 'Failed to create employee' });
  }
};

export const getEmployees = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 10, search, departmentId, designationId, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where: any = {};

    if (search) {
      where.OR = [
        { firstName: { contains: String(search), mode: 'insensitive' } },
        { lastName: { contains: String(search), mode: 'insensitive' } },
        { employeeCode: { contains: String(search), mode: 'insensitive' } },
        { email: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    if (departmentId) where.departmentId = String(departmentId);
    if (designationId) where.designationId = String(designationId);
    if (status) where.employmentStatus = String(status);

    const [employees, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        skip,
        take: Number(limit),
        include: {
          department: true,
          designation: true,
          reportingManager: {
            select: { id: true, firstName: true, lastName: true, employeeCode: true },
          },
          salaryStructure: true,
          user: {
            select: { id: true, role: true, isActive: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.employee.count({ where }),
    ]);

    res.json({
      employees,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
};

export const getEmployeeById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        designation: true,
        reportingManager: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true, email: true },
        },
        salaryStructure: true,
        user: {
          select: { id: true, role: true, isActive: true, lastLoginAt: true },
        },
        documents: true,
        _count: {
          select: { attendanceRecords: true, leaveRequests: true, payrollRecords: true },
        },
      },
    });

    if (!employee) {
      res.status(404).json({ error: 'Employee not found' });
      return;
    }

    res.json({ employee });
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ error: 'Failed to fetch employee' });
  }
};

export const updateEmployee = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const {
      firstName,
      lastName,
      email,
      mobile,
      address,
      dateOfBirth,
      departmentId,
      designationId,
      reportingManagerId,
      salaryStructureId,
      employmentStatus,
    } = req.body;

    // Check if employee exists
    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Employee not found' });
      return;
    }

    // Check email uniqueness if changed
    if (email !== existing.email) {
      const emailExists = await prisma.user.findUnique({ where: { email } });
      if (emailExists) {
        res.status(400).json({ error: 'Email already in use' });
        return;
      }
    }

    const employee = await prisma.employee.update({
      where: { id },
      data: {
        firstName,
        lastName,
        email,
        mobile,
        address,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        departmentId,
        designationId,
        reportingManagerId,
        salaryStructureId,
        employmentStatus,
      },
      include: {
        department: true,
        designation: true,
        reportingManager: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true },
        },
      },
    });

    // Update user email if changed
    if (email !== existing.email) {
      await prisma.user.update({
        where: { employeeId: id },
        data: { email },
      });
    }

    res.json({ message: 'Employee updated successfully', employee });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ error: 'Failed to update employee' });
  }
};

export const deleteEmployee = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee) {
      res.status(404).json({ error: 'Employee not found' });
      return;
    }

    // Soft delete - update status to TERMINATED
    await prisma.employee.update({
      where: { id },
      data: { employmentStatus: 'TERMINATED' },
    });

    // Deactivate user
    await prisma.user.update({
      where: { employeeId: id },
      data: { isActive: false },
    });

    res.json({ message: 'Employee terminated successfully' });
  } catch (error) {
    console.error('Delete employee error:', error);
    res.status(500).json({ error: 'Failed to terminate employee' });
  }
};

export const uploadDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const { documentType } = req.body;
    const file = req.file;

    if (!file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee) {
      res.status(404).json({ error: 'Employee not found' });
      return;
    }

    // In production, upload to cloud storage (Azure/AWS)
    // For now, store locally
    const fileUrl = `/uploads/${file.filename}`;

    const document = await prisma.employeeDocument.create({
      data: {
        employeeId: id,
        documentType: documentType as any,
        fileName: file.originalname,
        fileUrl,
        fileSize: file.size,
        mimeType: file.mimetype,
      },
    });

    res.status(201).json({ message: 'Document uploaded successfully', document });
  } catch (error) {
    console.error('Upload document error:', error);
    res.status(500).json({ error: 'Failed to upload document' });
  }
};

export const getEmployeeDocuments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    const documents = await prisma.employeeDocument.findMany({
      where: { employeeId: id },
      orderBy: { uploadedAt: 'desc' },
    });

    res.json({ documents });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
};

export const deleteDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id, docId } = req.params as { id: string; docId: string };

    await prisma.employeeDocument.delete({
      where: { id: docId, employeeId: id },
    });

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
};

export const getDashboardStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalEmployees,
      presentToday,
      absentToday,
      onLeaveToday,
      upcomingBirthdays,
      payrollStatus,
      deptStats,
      attendanceTrends,
      payrollSummary,
    ] = await Promise.all([
      prisma.employee.count({ where: { employmentStatus: 'ACTIVE' } }),
      prisma.attendance.count({
        where: { date: today, status: { in: ['PRESENT', 'LATE', 'HALF_DAY'] } },
      }),
      prisma.attendance.count({
        where: { date: today, status: 'ABSENT' },
      }),
      prisma.attendance.count({
        where: { date: today, status: 'ON_LEAVE' },
      }),
      prisma.employee.findMany({
        where: {
          employmentStatus: 'ACTIVE',
          dateOfBirth: {
            gte: today,
            lt: new Date(today.getFullYear(), today.getMonth() + 1, today.getDate() + 7),
          },
        },
        select: { id: true, firstName: true, lastName: true, dateOfBirth: true, employeeCode: true },
        take: 10,
      }),
      prisma.payroll.groupBy({
        by: ['status'],
        where: {
          month: today.getMonth() + 1,
          year: today.getFullYear(),
        },
        _count: true,
      }),
      prisma.employee.groupBy({
        by: ['departmentId'],
        where: { employmentStatus: 'ACTIVE' },
        _count: true,
      }),
      prisma.attendance.groupBy({
        by: ['status'],
        where: {
          date: {
            gte: new Date(today.getFullYear(), today.getMonth(), 1),
            lt: tomorrow,
          },
        },
        _count: true,
      }),
      prisma.payroll.aggregate({
        where: {
          month: today.getMonth() + 1,
          year: today.getFullYear(),
          status: 'COMPLETED',
        },
        _sum: { netPay: true, grossEarnings: true, totalDeductions: true },
      }),
    ]);

    // Get department names
    const departments = await prisma.department.findMany({
      where: { id: { in: deptStats.map((d) => d.departmentId) } },
    });

    const departmentWiseEmployees = deptStats.map((stat) => {
      const dept = departments.find((d) => d.id === stat.departmentId);
      return { department: dept?.name || 'Unknown', count: stat._count };
    });

    res.json({
      kpis: {
        totalEmployees,
        presentToday,
        absentToday,
        onLeaveToday,
        upcomingBirthdays: upcomingBirthdays.length,
        payrollStatus: payrollStatus.reduce((acc, p) => ({ ...acc, [p.status]: p._count }), {}),
      },
      charts: {
        departmentWiseEmployees,
        attendanceTrends: attendanceTrends.reduce((acc, a) => ({ ...acc, [a.status]: a._count }), {}),
        payrollSummary: {
          totalNetPay: payrollSummary._sum.netPay || 0,
          totalGrossEarnings: payrollSummary._sum.grossEarnings || 0,
          totalDeductions: payrollSummary._sum.totalDeductions || 0,
        },
      },
      upcomingBirthdays,
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};