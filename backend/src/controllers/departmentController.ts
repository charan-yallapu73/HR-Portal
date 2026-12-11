import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AuthenticatedRequest } from '../middleware/auth';

export const getDepartments = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const departments = await prisma.department.findMany({
      include: {
        _count: { select: { employees: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ departments });
  } catch (error) {
    console.error('Get departments error:', error);
    res.status(500).json({ error: 'Failed to fetch departments' });
  }
};

export const createDepartment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, description } = req.body;

    const department = await prisma.department.create({
      data: { name, description },
    });

    res.status(201).json({ message: 'Department created', department });
  } catch (error) {
    console.error('Create department error:', error);
    res.status(500).json({ error: 'Failed to create department' });
  }
};

export const updateDepartment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const { name, description } = req.body;

    const department = await prisma.department.update({
      where: { id },
      data: { name, description },
    });

    res.json({ message: 'Department updated', department });
  } catch (error) {
    console.error('Update department error:', error);
    res.status(500).json({ error: 'Failed to update department' });
  }
};

export const deleteDepartment = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    // Check if department has employees
    const count = await prisma.employee.count({ where: { departmentId: id } });
    if (count > 0) {
      res.status(400).json({ error: 'Cannot delete department with employees' });
      return;
    }

    await prisma.department.delete({ where: { id } });
    res.json({ message: 'Department deleted' });
  } catch (error) {
    console.error('Delete department error:', error);
    res.status(500).json({ error: 'Failed to delete department' });
  }
};

export const getDesignations = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const designations = await prisma.designation.findMany({
      include: {
        _count: { select: { employees: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ designations });
  } catch (error) {
    console.error('Get designations error:', error);
    res.status(500).json({ error: 'Failed to fetch designations' });
  }
};

export const createDesignation = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, description } = req.body;

    const designation = await prisma.designation.create({
      data: { name, description },
    });

    res.status(201).json({ message: 'Designation created', designation });
  } catch (error) {
    console.error('Create designation error:', error);
    res.status(500).json({ error: 'Failed to create designation' });
  }
};

export const updateDesignation = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const { name, description } = req.body;

    const designation = await prisma.designation.update({
      where: { id },
      data: { name, description },
    });

    res.json({ message: 'Designation updated', designation });
  } catch (error) {
    console.error('Update designation error:', error);
    res.status(500).json({ error: 'Failed to update designation' });
  }
};

export const deleteDesignation = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    const count = await prisma.employee.count({ where: { designationId: id } });
    if (count > 0) {
      res.status(400).json({ error: 'Cannot delete designation with employees' });
      return;
    }

    await prisma.designation.delete({ where: { id } });
    res.json({ message: 'Designation deleted' });
  } catch (error) {
    console.error('Delete designation error:', error);
    res.status(500).json({ error: 'Failed to delete designation' });
  }
};

export const getHolidays = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { year } = req.query;
    const where: any = {};
    if (year) {
      const start = new Date(Number(year), 0, 1);
      const end = new Date(Number(year), 11, 31, 23, 59, 59);
      where.date = { gte: start, lte: end };
    }

    const holidays = await prisma.holiday.findMany({
      where,
      orderBy: { date: 'asc' },
    });
    res.json({ holidays });
  } catch (error) {
    console.error('Get holidays error:', error);
    res.status(500).json({ error: 'Failed to fetch holidays' });
  }
};

export const createHoliday = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, date, isRecurring } = req.body;

    const holiday = await prisma.holiday.create({
      data: { name, date: new Date(date), isRecurring: isRecurring || false },
    });

    res.status(201).json({ message: 'Holiday created', holiday });
  } catch (error) {
    console.error('Create holiday error:', error);
    res.status(500).json({ error: 'Failed to create holiday' });
  }
};

export const deleteHoliday = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    await prisma.holiday.delete({ where: { id } });
    res.json({ message: 'Holiday deleted' });
  } catch (error) {
    console.error('Delete holiday error:', error);
    res.status(500).json({ error: 'Failed to delete holiday' });
  }
};