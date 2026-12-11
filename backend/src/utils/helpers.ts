import { prisma } from '../config/prisma';

export const generateEmployeeCode = async (): Promise<string> => {
  const count = await prisma.employee.count();
  const nextNumber = count + 1;
  return `EMP${String(nextNumber).padStart(4, '0')}`;
};

export const calculateWorkingDays = (
  startDate: Date,
  endDate: Date,
  holidays: Date[] = []
): number => {
  let count = 0;
  const current = new Date(startDate);
  const end = new Date(endDate);

  while (current <= end) {
    const dayOfWeek = current.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isHoliday = holidays.some(
      (h) => h.getDate() === current.getDate() && h.getMonth() === current.getMonth()
    );

    if (!isWeekend && !isHoliday) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
};

export const getMonthYear = (date: Date = new Date()): { month: number; year: number } => {
  return {
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  };
};