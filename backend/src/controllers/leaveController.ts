import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth';

export const applyLeave = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.employee?.id;
    if (!employeeId) {
      res.status(400).json({ error: 'Employee profile not found' });
      return;
    }

    const { leaveType, startDate, endDate, reason } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    if (start > end) {
      res.status(400).json({ error: 'Start date must be before end date' });
      return;
    }

    // Calculate total days (excluding weekends)
    let totalDays = 0;
    const current = new Date(start);
    while (current <= end) {
      const dayOfWeek = current.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        totalDays += 1;
      }
      current.setDate(current.getDate() + 1);
    }

    // Check leave balance
    const currentYear = new Date().getFullYear();
    const balance = await prisma.leaveBalance.findUnique({
      where: {
        employeeId_leaveType_year: {
          employeeId,
          leaveType: leaveType as any,
          year: currentYear,
        },
      },
    });

    if (!balance) {
      res.status(400).json({ error: 'Leave balance not configured' });
      return;
    }

    const availableDays = balance.totalDays - balance.usedDays - balance.pendingDays;
    if (totalDays > availableDays) {
      res.status(400).json({ error: 'Insufficient leave balance', availableDays });
      return;
    }

    // Check for overlapping leave requests
    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        employeeId,
        status: { in: ['PENDING', 'APPROVED'] },
        OR: [
          { startDate: { lte: end }, endDate: { gte: start } },
        ],
      },
    });

    if (overlapping) {
      res.status(400).json({ error: 'Overlapping leave request exists' });
      return;
    }

    const leaveRequest = await prisma.leaveRequest.create({
      data: {
        employeeId,
        leaveType: leaveType as any,
        startDate: start,
        endDate: end,
        totalDays,
        reason,
        status: 'PENDING',
      },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    // Update pending days
    await prisma.leaveBalance.update({
      where: { id: balance.id },
      data: { pendingDays: { increment: totalDays } },
    });

    res.status(201).json({ message: 'Leave request submitted', leaveRequest });
  } catch (error) {
    console.error('Apply leave error:', error);
    res.status(500).json({ error: 'Failed to submit leave request' });
  }
};

export const getLeaveRequests = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { employeeId, status, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    let where: any = {};

    // Employees can only see their own requests unless they're HR/Admin/Manager
    if (req.user?.role === 'EMPLOYEE') {
      where.employeeId = req.employee?.id;
    } else if (employeeId) {
      where.employeeId = String(employeeId);
    } else if (req.user?.role === 'MANAGER') {
      // Managers can see their team's requests
      const teamMembers = await prisma.employee.findMany({
        where: { reportingManagerId: req.employee?.id },
        select: { id: true },
      });
      where.employeeId = { in: teamMembers.map((m) => m.id) };
    }

    if (status) where.status = String(status);

    const [requests, total] = await Promise.all([
      prisma.leaveRequest.findMany({
        where,
        skip,
        take: Number(limit),
        include: {
          employee: {
            select: { id: true, employeeCode: true, firstName: true, lastName: true, departmentId: true },
            include: { department: true },
          },
          approvedBy: {
            select: { id: true, firstName: true, lastName: true, employeeCode: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.leaveRequest.count({ where }),
    ]);

    res.json({
      leaveRequests: requests,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get leave requests error:', error);
    res.status(500).json({ error: 'Failed to fetch leave requests' });
  }
};

export const getLeaveRequestById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    const leaveRequest = await prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true, email: true, departmentId: true },
          include: { department: true },
        },
        approvedBy: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true },
        },
      },
    });

    if (!leaveRequest) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    // Check permissions
    if (
      req.user?.role === 'EMPLOYEE' &&
      leaveRequest.employeeId !== req.employee?.id
    ) {
      res.status(403).json({ error: 'Not authorized to view this request' });
      return;
    }

    res.json({ leaveRequest });
  } catch (error) {
    console.error('Get leave request error:', error);
    res.status(500).json({ error: 'Failed to fetch leave request' });
  }
};

export const approveLeave = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const approverId = req.employee?.id;

    if (!approverId) {
      res.status(400).json({ error: 'Approver not found' });
      return;
    }

    const leaveRequest = await prisma.leaveRequest.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!leaveRequest) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    if (leaveRequest.status !== 'PENDING') {
      res.status(400).json({ error: 'Leave request already processed' });
      return;
    }

    // Check if user has permission to approve
    const canApprove =
      req.user?.role === 'SUPER_ADMIN' ||
      req.user?.role === 'HR_ADMIN' ||
      (req.user?.role === 'MANAGER' && leaveRequest.employee.reportingManagerId === approverId);

    if (!canApprove) {
      res.status(403).json({ error: 'Not authorized to approve this request' });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      // Update leave request
      const updated = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedById: approverId,
          approvedAt: new Date(),
        },
      });

      // Update leave balance
      await tx.leaveBalance.update({
        where: {
          employeeId_leaveType_year: {
            employeeId: leaveRequest.employeeId,
            leaveType: leaveRequest.leaveType,
            year: new Date().getFullYear(),
          },
        },
        data: {
          usedDays: { increment: leaveRequest.totalDays },
          pendingDays: { decrement: leaveRequest.totalDays },
        },
      });

      // Create attendance records for leave days
      const current = new Date(leaveRequest.startDate);
      const end = new Date(leaveRequest.endDate);
      while (current <= end) {
        const dayOfWeek = current.getDay();
        if (dayOfWeek !== 0 && dayOfWeek !== 6) {
          await tx.attendance.upsert({
            where: {
              employeeId_date: {
                employeeId: leaveRequest.employeeId,
                date: new Date(current),
              },
            },
            update: { status: 'ON_LEAVE' },
            create: {
              employeeId: leaveRequest.employeeId,
              date: new Date(current),
              status: 'ON_LEAVE',
            },
          });
        }
        current.setDate(current.getDate() + 1);
      }

      return updated;
    });

    res.json({ message: 'Leave request approved', leaveRequest: result });
  } catch (error) {
    console.error('Approve leave error:', error);
    res.status(500).json({ error: 'Failed to approve leave request' });
  }
};

export const rejectLeave = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const { rejectionReason } = req.body;
    const approverId = req.employee?.id;

    if (!approverId) {
      res.status(400).json({ error: 'Approver not found' });
      return;
    }

    const leaveRequest = await prisma.leaveRequest.findUnique({
      where: { id },
      include: { employee: true },
    });

    if (!leaveRequest) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    if (leaveRequest.status !== 'PENDING') {
      res.status(400).json({ error: 'Leave request already processed' });
      return;
    }

    // Check permissions
    const canReject =
      req.user?.role === 'SUPER_ADMIN' ||
      req.user?.role === 'HR_ADMIN' ||
      (req.user?.role === 'MANAGER' && leaveRequest.employee.reportingManagerId === approverId);

    if (!canReject) {
      res.status(403).json({ error: 'Not authorized to reject this request' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      // Update leave request
      await tx.leaveRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          approvedById: approverId,
          approvedAt: new Date(),
          rejectionReason,
        },
      });

      // Update leave balance - remove pending days
      await tx.leaveBalance.update({
        where: {
          employeeId_leaveType_year: {
            employeeId: leaveRequest.employeeId,
            leaveType: leaveRequest.leaveType,
            year: new Date().getFullYear(),
          },
        },
        data: { pendingDays: { decrement: leaveRequest.totalDays } },
      });
    });

    res.json({ message: 'Leave request rejected' });
  } catch (error) {
    console.error('Reject leave error:', error);
    res.status(500).json({ error: 'Failed to reject leave request' });
  }
};

export const cancelLeave = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const employeeId = req.employee?.id;

    if (!employeeId) {
      res.status(400).json({ error: 'Employee profile not found' });
      return;
    }

    const leaveRequest = await prisma.leaveRequest.findUnique({
      where: { id },
    });

    if (!leaveRequest) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    if (leaveRequest.employeeId !== employeeId) {
      res.status(403).json({ error: 'Not authorized to cancel this request' });
      return;
    }

    if (leaveRequest.status !== 'PENDING') {
      res.status(400).json({ error: 'Only pending requests can be cancelled' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.leaveRequest.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });

      await tx.leaveBalance.update({
        where: {
          employeeId_leaveType_year: {
            employeeId: leaveRequest.employeeId,
            leaveType: leaveRequest.leaveType,
            year: new Date().getFullYear(),
          },
        },
        data: { pendingDays: { decrement: leaveRequest.totalDays } },
      });
    });

    res.json({ message: 'Leave request cancelled' });
  } catch (error) {
    console.error('Cancel leave error:', error);
    res.status(500).json({ error: 'Failed to cancel leave request' });
  }
};

export const getLeaveBalance = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.employee?.id || (req.query.employeeId as string);

    if (!employeeId) {
      res.status(400).json({ error: 'Employee ID required' });
      return;
    }

    const currentYear = new Date().getFullYear();

    const balances = await prisma.leaveBalance.findMany({
      where: { employeeId, year: currentYear },
    });

    const leaveTypes = await prisma.leaveTypeConfig.findMany();

    const result = leaveTypes.map((lt) => {
      const balance = balances.find((b) => b.leaveType === lt.name);
      return {
        leaveType: lt.name,
        description: lt.description,
        maxDays: lt.maxDays,
        totalDays: balance?.totalDays || 0,
        usedDays: balance?.usedDays || 0,
        pendingDays: balance?.pendingDays || 0,
        availableDays: (balance?.totalDays || 0) - (balance?.usedDays || 0) - (balance?.pendingDays || 0),
      };
    });

    res.json({ leaveBalances: result, year: currentYear });
  } catch (error) {
    console.error('Get leave balance error:', error);
    res.status(500).json({ error: 'Failed to fetch leave balance' });
  }
};

export const getLeaveTypes = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const leaveTypes = await prisma.leaveTypeConfig.findMany({ orderBy: { name: 'asc' } });
    res.json({ leaveTypes });
  } catch (error) {
    console.error('Get leave types error:', error);
    res.status(500).json({ error: 'Failed to fetch leave types' });
  }
};

export const createLeaveType = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, description, maxDays, isCarryForward } = req.body;

    const leaveType = await prisma.leaveTypeConfig.create({
      data: {
        name: name as any,
        description,
        maxDays,
        isCarryForward,
      },
    });

    res.status(201).json({ message: 'Leave type created', leaveType });
  } catch (error) {
    console.error('Create leave type error:', error);
    res.status(500).json({ error: 'Failed to create leave type' });
  }
};

export const initializeLeaveBalances = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { year } = req.body;
    const targetYear = year || new Date().getFullYear();

    const employees = await prisma.employee.findMany({
      where: { employmentStatus: 'ACTIVE' },
      select: { id: true },
    });

    const leaveTypes = await prisma.leaveTypeConfig.findMany();

    for (const emp of employees) {
      for (const lt of leaveTypes) {
        await prisma.leaveBalance.upsert({
          where: {
            employeeId_leaveType_year: {
              employeeId: emp.id,
              leaveType: lt.name,
              year: targetYear,
            },
          },
          update: { totalDays: lt.maxDays },
          create: {
            employeeId: emp.id,
            leaveType: lt.name,
            totalDays: lt.maxDays,
            usedDays: 0,
            pendingDays: 0,
            year: targetYear,
          },
        });
      }
    }

    res.json({ message: `Leave balances initialized for ${targetYear}` });
  } catch (error) {
    console.error('Initialize leave balances error:', error);
    res.status(500).json({ error: 'Failed to initialize leave balances' });
  }
};