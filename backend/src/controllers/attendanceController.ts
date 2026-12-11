import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth';
import { format, startOfMonth, endOfMonth, subMonths, addMonths } from 'date-fns';

export const markAttendance = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { employeeId, date, checkInTime, checkOutTime, shiftId, notes } = req.body;
    const targetEmployeeId = employeeId || req.employee?.id;

    if (!targetEmployeeId) {
      res.status(400).json({ error: 'Employee ID required' });
      return;
    }

    const attendanceDate = date ? new Date(date) : new Date();
    attendanceDate.setHours(0, 0, 0, 0);

    // Check if holiday
    const holiday = await prisma.holiday.findFirst({
      where: { date: attendanceDate },
    });

    // Get shift for late calculation
    let shift = null;
    if (shiftId) {
      shift = await prisma.shift.findUnique({ where: { id: shiftId } });
    } else {
      // Get employee's default shift
      const emp = await prisma.employee.findUnique({
        where: { id: targetEmployeeId },
        include: { department: true },
      });
      // For now, get first shift
      shift = await prisma.shift.findFirst();
    }

    let status: any = 'PRESENT';
    let lateMinutes = 0;
    let isHalfDay = false;

    if (holiday) {
      status = 'HOLIDAY';
    } else if (checkInTime) {
      const checkIn = new Date(checkInTime);
      if (shift) {
        const shiftStart = new Date(attendanceDate);
        const [startHours, startMinutes] = shift.startTime.toTimeString().split(':');
        shiftStart.setHours(parseInt(startHours), parseInt(startMinutes), 0, 0);

        if (checkIn > shiftStart) {
          lateMinutes = Math.floor((checkIn.getTime() - shiftStart.getTime()) / 60000);
          if (lateMinutes > 15) {
            status = 'LATE';
          }
        }
      }
    } else {
      status = 'ABSENT';
    }

    if (checkOutTime && checkInTime) {
      const checkIn = new Date(checkInTime);
      const checkOut = new Date(checkOutTime);
      const hoursWorked = (checkOut.getTime() - checkIn.getTime()) / 3600000;
      if (hoursWorked < 4) {
        isHalfDay = true;
        status = 'HALF_DAY';
      }
    }

    const attendance = await prisma.attendance.upsert({
      where: {
        employeeId_date: {
          employeeId: targetEmployeeId,
          date: attendanceDate,
        },
      },
      update: {
        checkInTime: checkInTime ? new Date(checkInTime) : null,
        checkOutTime: checkOutTime ? new Date(checkOutTime) : null,
        status,
        shiftId: shift?.id,
        lateMinutes,
        isHalfDay,
        notes,
      },
      create: {
        employeeId: targetEmployeeId,
        date: attendanceDate,
        checkInTime: checkInTime ? new Date(checkInTime) : null,
        checkOutTime: checkOutTime ? new Date(checkOutTime) : null,
        status,
        shiftId: shift?.id,
        lateMinutes,
        isHalfDay,
        notes,
      },
    });

    res.json({ message: 'Attendance marked successfully', attendance });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
};

export const checkIn = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.employee?.id;
    if (!employeeId) {
      res.status(400).json({ error: 'Employee profile not found' });
      return;
    }

    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const existing = await prisma.attendance.findUnique({
      where: {
        employeeId_date: { employeeId, date: today },
      },
    });

    if (existing?.checkInTime) {
      res.status(400).json({ error: 'Already checked in today' });
      return;
    }

    // Get shift for late calculation
    const shift = await prisma.shift.findFirst();
    let status: any = 'PRESENT';
    let lateMinutes = 0;

    if (shift) {
      const shiftStart = new Date(today);
      const [startHours, startMinutes] = shift.startTime.toTimeString().split(':');
      shiftStart.setHours(parseInt(startHours), parseInt(startMinutes), 0, 0);

      if (now > shiftStart) {
        lateMinutes = Math.floor((now.getTime() - shiftStart.getTime()) / 60000);
        if (lateMinutes > 15) {
          status = 'LATE';
        }
      }
    }

    const attendance = await prisma.attendance.upsert({
      where: {
        employeeId_date: { employeeId, date: today },
      },
      update: {
        checkInTime: now,
        status,
        lateMinutes,
        shiftId: shift?.id,
      },
      create: {
        employeeId,
        date: today,
        checkInTime: now,
        status,
        lateMinutes,
        shiftId: shift?.id,
      },
    });

    res.json({ message: 'Checked in successfully', attendance });
  } catch (error) {
    console.error('Check in error:', error);
    res.status(500).json({ error: 'Failed to check in' });
  }
};

export const checkOut = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.employee?.id;
    if (!employeeId) {
      res.status(400).json({ error: 'Employee profile not found' });
      return;
    }

    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const existing = await prisma.attendance.findUnique({
      where: {
        employeeId_date: { employeeId, date: today },
      },
    });

    if (!existing) {
      res.status(400).json({ error: 'No check-in found for today' });
      return;
    }

    if (existing.checkOutTime) {
      res.status(400).json({ error: 'Already checked out today' });
      return;
    }

    let status = existing.status;
    let isHalfDay = existing.isHalfDay;

    if (existing.checkInTime) {
      const hoursWorked = (now.getTime() - existing.checkInTime.getTime()) / 3600000;
      if (hoursWorked < 4) {
        isHalfDay = true;
        status = 'HALF_DAY';
      }
    }

    const attendance = await prisma.attendance.update({
      where: { id: existing.id },
      data: {
        checkOutTime: now,
        status,
        isHalfDay,
      },
    });

    res.json({ message: 'Checked out successfully', attendance });
  } catch (error) {
    console.error('Check out error:', error);
    res.status(500).json({ error: 'Failed to check out' });
  }
};

export const getAttendance = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { employeeId, startDate, endDate, page = 1, limit = 30 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const targetEmployeeId = employeeId || req.employee?.id;
    if (!targetEmployeeId) {
      res.status(400).json({ error: 'Employee ID required' });
      return;
    }

    const where: any = { employeeId: targetEmployeeId };

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(String(startDate));
      if (endDate) where.date.lte = new Date(String(endDate));
    }

    const [records, total] = await Promise.all([
      prisma.attendance.findMany({
        where,
        skip,
        take: Number(limit),
        include: { shift: true },
        orderBy: { date: 'desc' },
      }),
      prisma.attendance.count({ where }),
    ]);

    res.json({
      attendance: records,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
};

export const getAttendanceCalendar = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { employeeId, year, month } = req.query;
    const targetEmployeeId = employeeId || req.employee?.id;
    if (!targetEmployeeId) {
      res.status(400).json({ error: 'Employee ID required' });
      return;
    }

    const targetYear = year ? Number(year) : new Date().getFullYear();
    const targetMonth = month ? Number(month) : new Date().getMonth() + 1;

    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);

    const records = await prisma.attendance.findMany({
      where: {
        employeeId: targetEmployeeId,
        date: { gte: startDate, lte: endDate },
      },
      include: { shift: true },
      orderBy: { date: 'asc' },
    });

    // Get holidays for the month
    const holidays = await prisma.holiday.findMany({
      where: { date: { gte: startDate, lte: endDate } },
    });

    // Build calendar
    const calendar: any[] = [];
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = format(d, 'yyyy-MM-dd');
      const record = records.find((r) => format(r.date, 'yyyy-MM-dd') === dateStr);
      const holiday = holidays.find((h) => format(h.date, 'yyyy-MM-dd') === dateStr);
      const dayOfWeek = d.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      calendar.push({
        date: dateStr,
        day: d.getDate(),
        isWeekend,
        isHoliday: !!holiday,
        holidayName: holiday?.name,
        status: record?.status || (isWeekend ? 'WEEKEND' : holiday ? 'HOLIDAY' : 'NOT_MARKED'),
        checkInTime: record?.checkInTime,
        checkOutTime: record?.checkOutTime,
        lateMinutes: record?.lateMinutes,
        isHalfDay: record?.isHalfDay,
      });
    }

    res.json({ calendar, year: targetYear, month: targetMonth });
  } catch (error) {
    console.error('Get attendance calendar error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance calendar' });
  }
};

export const getDailyAttendanceReport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(String(date)) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const records = await prisma.attendance.findMany({
      where: { date: targetDate },
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true, departmentId: true },
          include: { department: true },
        },
        shift: true,
      },
      orderBy: { employee: { employeeCode: 'asc' } },
    });

    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === 'PRESENT').length,
      absent: records.filter((r) => r.status === 'ABSENT').length,
      late: records.filter((r) => r.status === 'LATE').length,
      halfDay: records.filter((r) => r.status === 'HALF_DAY').length,
      onLeave: records.filter((r) => r.status === 'ON_LEAVE').length,
      holiday: records.filter((r) => r.status === 'HOLIDAY').length,
    };

    res.json({ date: format(targetDate, 'yyyy-MM-dd'), records, summary });
  } catch (error) {
    console.error('Daily attendance report error:', error);
    res.status(500).json({ error: 'Failed to generate daily attendance report' });
  }
};

export const getMonthlyAttendanceReport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { year, month, departmentId } = req.query;
    const targetYear = year ? Number(year) : new Date().getFullYear();
    const targetMonth = month ? Number(month) : new Date().getMonth() + 1;

    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);

    const where: any = { date: { gte: startDate, lte: endDate } };

    if (departmentId) {
      const employees = await prisma.employee.findMany({
        where: { departmentId: String(departmentId) },
        select: { id: true },
      });
      where.employeeId = { in: employees.map((e) => e.id) };
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeCode: true, firstName: true, lastName: true, departmentId: true },
          include: { department: true },
        },
      },
    });

    // Group by employee
    const employeeSummary: any = {};
    for (const record of records) {
      const empId = record.employeeId;
      if (!employeeSummary[empId]) {
        employeeSummary[empId] = {
          employee: record.employee,
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0,
          onLeave: 0,
          holiday: 0,
          totalLateMinutes: 0,
        };
      }
      const emp = employeeSummary[empId];
      emp[record.status.toLowerCase()] = (emp[record.status.toLowerCase()] || 0) + 1;
      emp.totalLateMinutes += record.lateMinutes || 0;
    }

    res.json({
      year: targetYear,
      month: targetMonth,
      summary: Object.values(employeeSummary),
    });
  } catch (error) {
    console.error('Monthly attendance report error:', error);
    res.status(500).json({ error: 'Failed to generate monthly attendance report' });
  }
};

export const getShifts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const shifts = await prisma.shift.findMany({ orderBy: { name: 'asc' } });
    res.json({ shifts });
  } catch (error) {
    console.error('Get shifts error:', error);
    res.status(500).json({ error: 'Failed to fetch shifts' });
  }
};

export const createShift = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, startTime, endTime, description } = req.body;

    const shift = await prisma.shift.create({
      data: {
        name,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        description,
      },
    });

    res.status(201).json({ message: 'Shift created successfully', shift });
  } catch (error) {
    console.error('Create shift error:', error);
    res.status(500).json({ error: 'Failed to create shift' });
  }
};