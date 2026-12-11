import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth';
import { calculateWorkingDays, formatCurrency, getMonthYear } from '../utils/helpers';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

export const getSalaryStructures = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const structures = await prisma.salaryStructure.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    res.json({ salaryStructures: structures });
  } catch (error) {
    console.error('Get salary structures error:', error);
    res.status(500).json({ error: 'Failed to fetch salary structures' });
  }
};

export const createSalaryStructure = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, basicSalary, hra, specialAllowance, travelAllowance, pf, esi, professionalTax, loanDeduction } = req.body;

    const structure = await prisma.salaryStructure.create({
      data: {
        name,
        basicSalary,
        hra,
        specialAllowance,
        travelAllowance,
        pf: pf || 0,
        esi: esi || 0,
        professionalTax: professionalTax || 0,
        loanDeduction: loanDeduction || 0,
      },
    });

    res.status(201).json({ message: 'Salary structure created', salaryStructure: structure });
  } catch (error) {
    console.error('Create salary structure error:', error);
    res.status(500).json({ error: 'Failed to create salary structure' });
  }
};

export const updateSalaryStructure = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const { name, basicSalary, hra, specialAllowance, travelAllowance, pf, esi, professionalTax, loanDeduction, isActive } = req.body;

    const structure = await prisma.salaryStructure.update({
      where: { id },
      data: {
        name,
        basicSalary,
        hra,
        specialAllowance,
        travelAllowance,
        pf,
        esi,
        professionalTax,
        loanDeduction,
        isActive,
      },
    });

    res.json({ message: 'Salary structure updated', salaryStructure: structure });
  } catch (error) {
    console.error('Update salary structure error:', error);
    res.status(500).json({ error: 'Failed to update salary structure' });
  }
};

export const deleteSalaryStructure = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    await prisma.salaryStructure.update({
      where: { id },
      data: { isActive: false },
    });

    res.json({ message: 'Salary structure deactivated' });
  } catch (error) {
    console.error('Delete salary structure error:', error);
    res.status(500).json({ error: 'Failed to deactivate salary structure' });
  }
};

export const generatePayroll = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { month, year, employeeIds } = req.body;
    const { month: currentMonth, year: currentYear } = getMonthYear();
    const targetMonth = month || currentMonth;
    const targetYear = year || currentYear;

    // Get employees to process
    const where: any = { employmentStatus: 'ACTIVE', salaryStructureId: { not: null } };
    if (employeeIds && employeeIds.length > 0) {
      where.id = { in: employeeIds };
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        salaryStructure: true,
        department: true,
        designation: true,
      },
    });

    // Get holidays for the month
    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);
    const holidays = await prisma.holiday.findMany({
      where: { date: { gte: startDate, lte: endDate } },
    });
    const holidayDates = holidays.map((h) => h.date);

    // Get attendance for the month
    const attendanceRecords = await prisma.attendance.findMany({
      where: {
        employeeId: { in: employees.map((e) => e.id) },
        date: { gte: startDate, lte: endDate },
      },
    });

    // Get approved leave days
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: employees.map((e) => e.id) },
        status: 'APPROVED',
        OR: [
          { startDate: { lte: endDate }, endDate: { gte: startDate } },
        ],
      },
    });

    const results = [];

    for (const emp of employees) {
      if (!emp.salaryStructure) continue;

      const structure = emp.salaryStructure;
      const empAttendance = attendanceRecords.filter((a) => a.employeeId === emp.id);
      const empLeaves = leaveRequests.filter((l) => l.employeeId === emp.id);

      // Calculate working days
      const workingDays = calculateWorkingDays(startDate, endDate, holidayDates);

      // Calculate present, absent, leave days
      const presentDays = empAttendance.filter((a) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(a.status)).length;
      const absentDays = empAttendance.filter((a) => a.status === 'ABSENT').length;
      const lateDays = empAttendance.filter((a) => a.status === 'LATE').length;
      const halfDays = empAttendance.filter((a) => a.status === 'HALF_DAY').length;
      const leaveDays = empLeaves.reduce((sum, l) => sum + l.totalDays, 0);

      // Late deductions (e.g., ₹50 per late arrival after 3)
      const lateDeductions = Math.max(0, lateDays - 3) * 50;

      // Leave deductions for LOP
      const lopLeaves = empLeaves.filter((l) => l.leaveType === 'LOP');
      const leaveDeductions = lopLeaves.reduce((sum, l) => sum + l.totalDays, 0) * (structure.basicSalary / workingDays);

      // Earnings (pro-rated for actual working days)
      const dailyRate = structure.basicSalary / workingDays;
      const actualWorkingDays = presentDays + halfDays * 0.5 + leaveDays;

      const basicEarnings = dailyRate * actualWorkingDays;
      const hraEarnings = (structure.hra / structure.basicSalary) * basicEarnings;
      const specialAllowanceEarnings = (structure.specialAllowance / structure.basicSalary) * basicEarnings;
      const travelAllowanceEarnings = (structure.travelAllowance / workingDays) * actualWorkingDays;

      const grossEarnings = basicEarnings + hraEarnings + specialAllowanceEarnings + travelAllowanceEarnings;

      // Deductions
      const pfDeduction = Math.min(structure.pf, basicEarnings * 0.12); // 12% of basic, capped at PF limit
      const esiDeduction = structure.esi > 0 && grossEarnings <= 21000 ? grossEarnings * 0.0075 : 0; // 0.75% if applicable
      const professionalTaxDeduction = structure.professionalTax;
      const loanDeductionAmount = structure.loanDeduction;

      const totalDeductions = pfDeduction + esiDeduction + professionalTaxDeduction + loanDeductionAmount + lateDeductions + leaveDeductions;
      const netPay = grossEarnings - totalDeductions;

      const payroll = await prisma.payroll.create({
        data: {
          employeeId: emp.id,
          salaryStructureId: structure.id,
          month: targetMonth,
          year: targetYear,
          workingDays,
          presentDays,
          absentDays,
          leaveDays,
          lateDeductions,
          leaveDeductions,
          basicEarnings,
          hraEarnings,
          specialAllowanceEarnings,
          travelAllowanceEarnings,
          bonusIncentives: 0,
          grossEarnings,
          pfDeduction,
          esiDeduction,
          professionalTaxDeduction,
          loanDeductionAmount,
          totalDeductions,
          netPay,
          status: 'COMPLETED',
          processedAt: new Date(),
        },
      });

      results.push({ employee: emp.employeeCode, payroll });
    }

    res.json({ message: `Payroll generated for ${results.length} employees`, results });
  } catch (error) {
    console.error('Generate payroll error:', error);
    res.status(500).json({ error: 'Failed to generate payroll' });
  }
};

export const getPayroll = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { month, year, employeeId, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const { month: currentMonth, year: currentYear } = getMonthYear();

    const where: any = {
      month: month ? Number(month) : currentMonth,
      year: year ? Number(year) : currentYear,
    };

    if (employeeId) where.employeeId = String(employeeId);
    if (req.user?.role === 'EMPLOYEE') where.employeeId = req.employee?.id;

    const [payroll, total] = await Promise.all([
      prisma.payroll.findMany({
        where,
        skip,
        take: Number(limit),
        include: {
          employee: {
            select: { id: true, employeeCode: true, firstName: true, lastName: true, departmentId: true },
            include: { department: true },
          },
          salaryStructure: true,
        },
        orderBy: { employee: { employeeCode: 'asc' } },
      }),
      prisma.payroll.count({ where }),
    ]);

    res.json({
      payroll,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    console.error('Get payroll error:', error);
    res.status(500).json({ error: 'Failed to fetch payroll' });
  }
};

export const getPayrollById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    const payroll = await prisma.payroll.findUnique({
      where: { id },
      include: {
        employee: {
          include: { department: true, designation: true, salaryStructure: true },
        },
        salaryStructure: true,
      },
    });

    if (!payroll) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }

    // Check permissions
    if (req.user?.role === 'EMPLOYEE' && payroll.employeeId !== req.employee?.id) {
      res.status(403).json({ error: 'Not authorized' });
      return;
    }

    res.json({ payroll });
  } catch (error) {
    console.error('Get payroll by ID error:', error);
    res.status(500).json({ error: 'Failed to fetch payroll' });
  }
};

const generatePayslipPDF = (payroll: any): Promise<Buffer> => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const emp = payroll.employee;
    const struct = payroll.salaryStructure;

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text('PAY SLIP', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').text(`Month: ${payroll.month}/${payroll.year}`, { align: 'center' });
    doc.moveDown(1);

    // Employee Info
    doc.fontSize(12).font('Helvetica-Bold').text('EMPLOYEE DETAILS');
    doc.moveDown(0.3);
    const empInfo = [
      ['Employee Code:', emp.employeeCode],
      ['Name:', `${emp.firstName} ${emp.lastName}`],
      ['Department:', emp.department?.name || 'N/A'],
      ['Designation:', emp.designation?.name || 'N/A'],
      ['Joining Date:', emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString() : 'N/A'],
    ];

    let y = doc.y;
    empInfo.forEach(([label, value]) => {
      doc.font('Helvetica-Bold').text(label, 50, y, { width: 150 });
      doc.font('Helvetica').text(value, 200, y, { width: 300 });
      y += 18;
    });
    doc.y = y + 10;

    // Attendance Summary
    doc.fontSize(12).font('Helvetica-Bold').text('ATTENDANCE SUMMARY');
    doc.moveDown(0.3);
    const attInfo = [
      ['Working Days:', payroll.workingDays.toString()],
      ['Present Days:', payroll.presentDays.toString()],
      ['Absent Days:', payroll.absentDays.toString()],
      ['Leave Days:', payroll.leaveDays.toString()],
    ];

    y = doc.y;
    attInfo.forEach(([label, value]) => {
      doc.font('Helvetica-Bold').text(label, 50, y, { width: 150 });
      doc.font('Helvetica').text(value, 200, y, { width: 100 });
      y += 18;
    });
    doc.y = y + 10;

    // Earnings
    doc.fontSize(12).font('Helvetica-Bold').text('EARNINGS');
    doc.moveDown(0.3);

    const earnings = [
      ['Basic Salary', formatCurrency(payroll.basicEarnings)],
      ['HRA', formatCurrency(payroll.hraEarnings)],
      ['Special Allowance', formatCurrency(payroll.specialAllowanceEarnings)],
      ['Travel Allowance', formatCurrency(payroll.travelAllowanceEarnings)],
      ['Bonus/Incentives', formatCurrency(payroll.bonusIncentives)],
    ];

    // Table header
    doc.font('Helvetica-Bold');
    doc.text('Component', 50, doc.y, { width: 300 });
    doc.text('Amount', 400, doc.y, { width: 100, align: 'right' });
    doc.moveDown(0.2);
    doc.moveTo(50, doc.y).lineTo(500, doc.y).stroke();
    doc.moveDown(0.2);

    earnings.forEach(([component, amount]) => {
      doc.font('Helvetica').text(component, 50, doc.y, { width: 300 });
      doc.text(amount, 400, doc.y, { width: 100, align: 'right' });
      doc.moveDown(0.3);
    });

    doc.moveTo(50, doc.y).lineTo(500, doc.y).stroke();
    doc.moveDown(0.2);
    doc.font('Helvetica-Bold').text('Gross Earnings', 50, doc.y, { width: 300 });
    doc.text(formatCurrency(payroll.grossEarnings), 400, doc.y, { width: 100, align: 'right' });
    doc.moveDown(1);

    // Deductions
    doc.fontSize(12).font('Helvetica-Bold').text('DEDUCTIONS');
    doc.moveDown(0.3);

    const deductions = [
      ['Provident Fund (PF)', formatCurrency(payroll.pfDeduction)],
      ['ESI', formatCurrency(payroll.esiDeduction)],
      ['Professional Tax', formatCurrency(payroll.professionalTaxDeduction)],
      ['Loan Deduction', formatCurrency(payroll.loanDeductionAmount)],
      ['Late Deductions', formatCurrency(payroll.lateDeductions)],
      ['Leave Deductions (LOP)', formatCurrency(payroll.leaveDeductions)],
    ];

    doc.font('Helvetica-Bold');
    doc.text('Component', 50, doc.y, { width: 300 });
    doc.text('Amount', 400, doc.y, { width: 100, align: 'right' });
    doc.moveDown(0.2);
    doc.moveTo(50, doc.y).lineTo(500, doc.y).stroke();
    doc.moveDown(0.2);

    deductions.forEach(([component, amount]) => {
      doc.font('Helvetica').text(component, 50, doc.y, { width: 300 });
      doc.text(amount, 400, doc.y, { width: 100, align: 'right' });
      doc.moveDown(0.3);
    });

    doc.moveTo(50, doc.y).lineTo(500, doc.y).stroke();
    doc.moveDown(0.2);
    doc.font('Helvetica-Bold').text('Total Deductions', 50, doc.y, { width: 300 });
    doc.text(formatCurrency(payroll.totalDeductions), 400, doc.y, { width: 100, align: 'right' });
    doc.moveDown(1);

    // Net Pay
    doc.fontSize(14).font('Helvetica-Bold').text('NET PAYABLE AMOUNT', 50, doc.y, { width: 300 });
    doc.fontSize(16).text(formatCurrency(payroll.netPay), 400, doc.y, { width: 100, align: 'right' });
    doc.moveDown(2);

    // Footer
    doc.fontSize(8).font('Helvetica').text('This is a computer-generated payslip. No signature required.', 50, doc.y, { align: 'center', width: 500 });
    doc.moveDown(0.5);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 50, doc.y, { align: 'center', width: 500 });

    doc.end();
  });
};

export const generatePayslip = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { payrollId } = req.params as { payrollId: string };

    const payroll = await prisma.payroll.findUnique({
      where: { id: payrollId },
      include: {
        employee: { include: { department: true, designation: true, salaryStructure: true } },
        salaryStructure: true,
      },
    });

    if (!payroll) {
      res.status(404).json({ error: 'Payroll record not found' });
      return;
    }

    // Check if payslip already exists
    let payslip = await prisma.payslip.findUnique({ where: { payrollId } });

    // Generate PDF
    const pdfBuffer = await generatePayslipPDF(payroll);

    // In production, upload to cloud storage
    // For now, save locally
    const uploadDir = path.join(__dirname, '../../uploads/payslips');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const fileName = `payslip_${payroll.employee.employeeCode}_${payroll.month}_${payroll.year}.pdf`;
    const filePath = path.join(uploadDir, fileName);
    fs.writeFileSync(filePath, pdfBuffer);

    const pdfUrl = `/uploads/payslips/${fileName}`;

    if (payslip) {
      payslip = await prisma.payslip.update({
        where: { id: payslip.id },
        data: { pdfUrl, generatedAt: new Date() },
      });
    } else {
      payslip = await prisma.payslip.create({
        data: { employeeId: payroll.employeeId, payrollId, pdfUrl },
      });
    }

    res.json({ message: 'Payslip generated', payslip, pdfUrl });
  } catch (error) {
    console.error('Generate payslip error:', error);
    res.status(500).json({ error: 'Failed to generate payslip' });
  }
};

export const downloadPayslip = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { payrollId } = req.params as { payrollId: string };

    const payslip = await prisma.payslip.findUnique({
      where: { payrollId },
      include: { payroll: { include: { employee: true } } },
    });

    if (!payslip || !payslip.pdfUrl) {
      res.status(404).json({ error: 'Payslip not found' });
      return;
    }

    // Check permissions
    if (req.user?.role === 'EMPLOYEE' && payslip.employeeId !== req.employee?.id) {
      res.status(403).json({ error: 'Not authorized' });
      return;
    }

    const filePath = path.join(__dirname, '../../', payslip.pdfUrl);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Payslip file not found' });
      return;
    }

    res.download(filePath, `payslip_${payslip.payroll.employee.employeeCode}_${payslip.payroll.month}_${payslip.payroll.year}.pdf`);
  } catch (error) {
    console.error('Download payslip error:', error);
    res.status(500).json({ error: 'Failed to download payslip' });
  }
};

export const getPayslipHistory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employeeId = req.employee?.id || (req.query.employeeId as string);

    if (!employeeId) {
      res.status(400).json({ error: 'Employee ID required' });
      return;
    }

    const payslips = await prisma.payslip.findMany({
      where: { employeeId },
      include: {
        payroll: {
          include: { salaryStructure: true },
        },
      },
      orderBy: { generatedAt: 'desc' },
    });

    res.json({ payslips });
  } catch (error) {
    console.error('Get payslip history error:', error);
    res.status(500).json({ error: 'Failed to fetch payslip history' });
  }
};

export const emailPayslip = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { payrollId } = req.params as { payrollId: string };

    const payslip = await prisma.payslip.findUnique({
      where: { payrollId },
      include: { payroll: { include: { employee: true } } },
    });

    if (!payslip) {
      res.status(404).json({ error: 'Payslip not found' });
      return;
    }

    // In production, send email with attachment
    // For now, just mark as emailed
    await prisma.payslip.update({
      where: { id: payslip.id },
      data: { isEmailed: true, emailedAt: new Date() },
    });

    res.json({ message: 'Payslip emailed successfully' });
  } catch (error) {
    console.error('Email payslip error:', error);
    res.status(500).json({ error: 'Failed to email payslip' });
  }
};

export const getPayrollSummary = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { month, year } = req.query;
    const { month: currentMonth, year: currentYear } = getMonthYear();
    const targetMonth = month ? Number(month) : currentMonth;
    const targetYear = year ? Number(year) : currentYear;

    const summary = await prisma.payroll.aggregate({
      where: { month: targetMonth, year: targetYear, status: 'COMPLETED' },
      _sum: {
        grossEarnings: true,
        totalDeductions: true,
        netPay: true,
        basicEarnings: true,
        hraEarnings: true,
        pfDeduction: true,
        esiDeduction: true,
        professionalTaxDeduction: true,
      },
      _count: true,
    });

    const byDepartment = await prisma.payroll.findMany({
      where: { month: targetMonth, year: targetYear, status: 'COMPLETED' },
      include: { employee: { include: { department: true } } },
    });

    const deptSummary: any = {};
    byDepartment.forEach((p) => {
      const dept = p.employee.department?.name || 'Unknown';
      if (!deptSummary[dept]) {
        deptSummary[dept] = { employees: 0, grossEarnings: 0, netPay: 0 };
      }
      deptSummary[dept].employees++;
      deptSummary[dept].grossEarnings += p.grossEarnings;
      deptSummary[dept].netPay += p.netPay;
    });

    res.json({
      month: targetMonth,
      year: targetYear,
      summary: {
        totalEmployees: summary._count,
        totalGrossEarnings: summary._sum.grossEarnings || 0,
        totalDeductions: summary._sum.totalDeductions || 0,
        totalNetPay: summary._sum.netPay || 0,
        totalBasic: summary._sum.basicEarnings || 0,
        totalHRA: summary._sum.hraEarnings || 0,
        totalPF: summary._sum.pfDeduction || 0,
        totalESI: summary._sum.esiDeduction || 0,
        totalPT: summary._sum.professionalTaxDeduction || 0,
      },
      byDepartment: Object.entries(deptSummary).map(([department, data]: [string, any]) => ({
        department,
        ...data,
      })),
    });
  } catch (error) {
    console.error('Payroll summary error:', error);
    res.status(500).json({ error: 'Failed to fetch payroll summary' });
  }
};