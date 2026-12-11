import { PrismaClient, UserRole, EmploymentStatus, LeaveType, DocumentType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create default departments
  const departments = await Promise.all([
    prisma.department.upsert({
      where: { name: 'Human Resources' },
      update: {},
      create: { name: 'Human Resources', description: 'HR Department' },
    }),
    prisma.department.upsert({
      where: { name: 'Engineering' },
      update: {},
      create: { name: 'Engineering', description: 'Software Engineering Department' },
    }),
    prisma.department.upsert({
      where: { name: 'Finance' },
      update: {},
      create: { name: 'Finance', description: 'Finance and Accounting Department' },
    }),
    prisma.department.upsert({
      where: { name: 'Marketing' },
      update: {},
      create: { name: 'Marketing', description: 'Marketing and Sales Department' },
    }),
    prisma.department.upsert({
      where: { name: 'Operations' },
      update: {},
      create: { name: 'Operations', description: 'Operations Department' },
    }),
  ]);

  console.log('✅ Departments created');

  // Create default designations
  const designations = await Promise.all([
    prisma.designation.upsert({
      where: { name: 'CEO' },
      update: {},
      create: { name: 'CEO', description: 'Chief Executive Officer' },
    }),
    prisma.designation.upsert({
      where: { name: 'CTO' },
      update: {},
      create: { name: 'CTO', description: 'Chief Technology Officer' },
    }),
    prisma.designation.upsert({
      where: { name: 'HR Manager' },
      update: {},
      create: { name: 'HR Manager', description: 'Human Resources Manager' },
    }),
    prisma.designation.upsert({
      where: { name: 'Senior Developer' },
      update: {},
      create: { name: 'Senior Developer', description: 'Senior Software Developer' },
    }),
    prisma.designation.upsert({
      where: { name: 'Developer' },
      update: {},
      create: { name: 'Developer', description: 'Software Developer' },
    }),
    prisma.designation.upsert({
      where: { name: 'Accountant' },
      update: {},
      create: { name: 'Accountant', description: 'Finance Accountant' },
    }),
    prisma.designation.upsert({
      where: { name: 'Marketing Executive' },
      update: {},
      create: { name: 'Marketing Executive', description: 'Marketing Executive' },
    }),
    prisma.designation.upsert({
      where: { name: 'Operations Manager' },
      update: {},
      create: { name: 'Operations Manager', description: 'Operations Manager' },
    }),
  ]);

  console.log('✅ Designations created');

  // Create default shifts
  const shifts = await Promise.all([
    prisma.shift.upsert({
      where: { name: 'General Shift' },
      update: {},
      create: {
        name: 'General Shift',
        startTime: new Date('2024-01-01T09:00:00'),
        endTime: new Date('2024-01-01T18:00:00'),
        description: 'Standard 9 AM - 6 PM shift',
      },
    }),
    prisma.shift.upsert({
      where: { name: 'Morning Shift' },
      update: {},
      create: {
        name: 'Morning Shift',
        startTime: new Date('2024-01-01T06:00:00'),
        endTime: new Date('2024-01-01T14:00:00'),
        description: 'Early morning shift',
      },
    }),
    prisma.shift.upsert({
      where: { name: 'Night Shift' },
      update: {},
      create: {
        name: 'Night Shift',
        startTime: new Date('2024-01-01T22:00:00'),
        endTime: new Date('2024-01-02T06:00:00'),
        description: 'Night shift',
      },
    }),
  ]);

  console.log('✅ Shifts created');

  // Create default leave types
  const leaveTypes = await Promise.all([
    prisma.leaveTypeConfig.upsert({
      where: { name: 'CASUAL' },
      update: {},
      create: { name: 'CASUAL', description: 'Casual Leave', maxDays: 12, isCarryForward: false },
    }),
    prisma.leaveTypeConfig.upsert({
      where: { name: 'SICK' },
      update: {},
      create: { name: 'SICK', description: 'Sick Leave', maxDays: 10, isCarryForward: false },
    }),
    prisma.leaveTypeConfig.upsert({
      where: { name: 'EARNED' },
      update: {},
      create: { name: 'EARNED', description: 'Earned Leave', maxDays: 15, isCarryForward: true },
    }),
    prisma.leaveTypeConfig.upsert({
      where: { name: 'LOP' },
      update: {},
      create: { name: 'LOP', description: 'Loss of Pay', maxDays: 365, isCarryForward: false },
    }),
  ]);

  console.log('✅ Leave types created');

  // Create default salary structures
  const salaryStructures = await Promise.all([
    prisma.salaryStructure.upsert({
      where: { name: 'Standard' },
      update: {},
      create: {
        name: 'Standard',
        basicSalary: 30000,
        hra: 12000,
        specialAllowance: 5000,
        travelAllowance: 3000,
        pf: 1800,
        esi: 0,
        professionalTax: 200,
        loanDeduction: 0,
        isActive: true,
      },
    }),
    prisma.salaryStructure.upsert({
      where: { name: 'Senior' },
      update: {},
      create: {
        name: 'Senior',
        basicSalary: 50000,
        hra: 20000,
        specialAllowance: 10000,
        travelAllowance: 5000,
        pf: 1800,
        esi: 0,
        professionalTax: 200,
        loanDeduction: 0,
        isActive: true,
      },
    }),
    prisma.salaryStructure.upsert({
      where: { name: 'Executive' },
      update: {},
      create: {
        name: 'Executive',
        basicSalary: 80000,
        hra: 32000,
        specialAllowance: 15000,
        travelAllowance: 8000,
        pf: 1800,
        esi: 0,
        professionalTax: 200,
        loanDeduction: 0,
        isActive: true,
      },
    }),
  ]);

  console.log('✅ Salary structures created');

  // Create default holidays for current year
  const currentYear = new Date().getFullYear();
  const holidays = [
    { name: 'Republic Day', date: new Date(currentYear, 0, 26), isRecurring: true },
    { name: 'Independence Day', date: new Date(currentYear, 7, 15), isRecurring: true },
    { name: 'Gandhi Jayanti', date: new Date(currentYear, 9, 2), isRecurring: true },
    { name: 'Christmas', date: new Date(currentYear, 11, 25), isRecurring: true },
    { name: 'New Year', date: new Date(currentYear, 0, 1), isRecurring: true },
  ];

  for (const holiday of holidays) {
    await prisma.holiday.upsert({
      where: { id: `${holiday.name}-${currentYear}` },
      update: {},
      create: holiday,
    });
  }

  console.log('✅ Holidays created');

  // Create Super Admin user
  const passwordHash = await bcrypt.hash('admin123', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@company.com' },
    update: {},
    create: {
      email: 'admin@company.com',
      passwordHash,
      role: 'SUPER_ADMIN',
    },
  });

  console.log('✅ Super Admin user created');

  // Create HR Admin user
  const hrUser = await prisma.user.upsert({
    where: { email: 'hr@company.com' },
    update: {},
    create: {
      email: 'hr@company.com',
      passwordHash,
      role: 'HR_ADMIN',
    },
  });

  console.log('✅ HR Admin user created');

  // Create Manager user
  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@company.com' },
    update: {},
    create: {
      email: 'manager@company.com',
      passwordHash,
      role: 'MANAGER',
    },
  });

  console.log('✅ Manager user created');

  // Create sample employees
  const hrDept = departments.find(d => d.name === 'Human Resources')!;
  const engDept = departments.find(d => d.name === 'Engineering')!;
  const finDept = departments.find(d => d.name === 'Finance')!;
  const mktDept = departments.find(d => d.name === 'Marketing')!;
  const opsDept = departments.find(d => d.name === 'Operations')!;

  const hrManagerDesig = designations.find(d => d.name === 'HR Manager')!;
  const ctoDesig = designations.find(d => d.name === 'CTO')!;
  const srDevDesig = designations.find(d => d.name === 'Senior Developer')!;
  const devDesig = designations.find(d => d.name === 'Developer')!;
  const accountantDesig = designations.find(d => d.name === 'Accountant')!;
  const mktExecDesig = designations.find(d => d.name === 'Marketing Executive')!;
  const opsMgrDesig = designations.find(d => d.name === 'Operations Manager')!;

  const standardStruct = salaryStructures.find(s => s.name === 'Standard')!;
  const seniorStruct = salaryStructures.find(s => s.name === 'Senior')!;
  const execStruct = salaryStructures.find(s => s.name === 'Executive')!;

  // Create HR Manager employee
  const hrManager = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0001' },
    update: {},
    create: {
      employeeCode: 'EMP0001',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya.sharma@company.com',
      mobile: '9876543210',
      address: '123 HR Street, Mumbai',
      dateOfBirth: new Date('1990-05-15'),
      joiningDate: new Date('2020-01-15'),
      departmentId: hrDept.id,
      designationId: hrManagerDesig.id,
      salaryStructureId: execStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'priya.sharma@company.com' },
    update: {},
    create: {
      email: 'priya.sharma@company.com',
      passwordHash,
      role: 'HR_ADMIN',
      employeeId: hrManager.id,
    },
  });

  // Create CTO employee
  const cto = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0002' },
    update: {},
    create: {
      employeeCode: 'EMP0002',
      firstName: 'Rajesh',
      lastName: 'Kumar',
      email: 'rajesh.kumar@company.com',
      mobile: '9876543211',
      address: '456 Tech Park, Bangalore',
      dateOfBirth: new Date('1985-08-20'),
      joiningDate: new Date('2018-03-01'),
      departmentId: engDept.id,
      designationId: ctoDesig.id,
      salaryStructureId: execStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'rajesh.kumar@company.com' },
    update: {},
    create: {
      email: 'rajesh.kumar@company.com',
      passwordHash,
      role: 'MANAGER',
      employeeId: cto.id,
    },
  });

  // Create Senior Developer
  const srDev = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0003' },
    update: {},
    create: {
      employeeCode: 'EMP0003',
      firstName: 'Amit',
      lastName: 'Patel',
      email: 'amit.patel@company.com',
      mobile: '9876543212',
      address: '789 Dev Lane, Pune',
      dateOfBirth: new Date('1992-11-10'),
      joiningDate: new Date('2021-06-15'),
      departmentId: engDept.id,
      designationId: srDevDesig.id,
      reportingManagerId: cto.id,
      salaryStructureId: seniorStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'amit.patel@company.com' },
    update: {},
    create: {
      email: 'amit.patel@company.com',
      passwordHash,
      role: 'EMPLOYEE',
      employeeId: srDev.id,
    },
  });

  // Create Developer
  const dev = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0004' },
    update: {},
    create: {
      employeeCode: 'EMP0004',
      firstName: 'Sneha',
      lastName: 'Singh',
      email: 'sneha.singh@company.com',
      mobile: '9876543213',
      address: '321 Code Street, Hyderabad',
      dateOfBirth: new Date('1995-03-25'),
      joiningDate: new Date('2022-09-01'),
      departmentId: engDept.id,
      designationId: devDesig.id,
      reportingManagerId: srDev.id,
      salaryStructureId: standardStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'sneha.singh@company.com' },
    update: {},
    create: {
      email: 'sneha.singh@company.com',
      passwordHash,
      role: 'EMPLOYEE',
      employeeId: dev.id,
    },
  });

  // Create Accountant
  const accountant = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0005' },
    update: {},
    create: {
      employeeCode: 'EMP0005',
      firstName: 'Vikram',
      lastName: 'Mehta',
      email: 'vikram.mehta@company.com',
      mobile: '9876543214',
      address: '555 Finance Road, Delhi',
      dateOfBirth: new Date('1988-07-12'),
      joiningDate: new Date('2019-04-10'),
      departmentId: finDept.id,
      designationId: accountantDesig.id,
      salaryStructureId: standardStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'vikram.mehta@company.com' },
    update: {},
    create: {
      email: 'vikram.mehta@company.com',
      passwordHash,
      role: 'EMPLOYEE',
      employeeId: accountant.id,
    },
  });

  // Create Marketing Executive
  const mktExec = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0006' },
    update: {},
    create: {
      employeeCode: 'EMP0006',
      firstName: 'Anjali',
      lastName: 'Reddy',
      email: 'anjali.reddy@company.com',
      mobile: '9876543215',
      address: '777 Market Ave, Chennai',
      dateOfBirth: new Date('1993-12-05'),
      joiningDate: new Date('2021-11-20'),
      departmentId: mktDept.id,
      designationId: mktExecDesig.id,
      salaryStructureId: standardStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'anjali.reddy@company.com' },
    update: {},
    create: {
      email: 'anjali.reddy@company.com',
      passwordHash,
      role: 'EMPLOYEE',
      employeeId: mktExec.id,
    },
  });

  // Create Operations Manager
  const opsMgr = await prisma.employee.upsert({
    where: { employeeCode: 'EMP0007' },
    update: {},
    create: {
      employeeCode: 'EMP0007',
      firstName: 'Karan',
      lastName: 'Gupta',
      email: 'karan.gupta@company.com',
      mobile: '9876543216',
      address: '999 Ops Blvd, Kolkata',
      dateOfBirth: new Date('1987-02-18'),
      joiningDate: new Date('2019-08-01'),
      departmentId: opsDept.id,
      designationId: opsMgrDesig.id,
      salaryStructureId: seniorStruct.id,
      employmentStatus: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'karan.gupta@company.com' },
    update: {},
    create: {
      email: 'karan.gupta@company.com',
      passwordHash,
      role: 'MANAGER',
      employeeId: opsMgr.id,
    },
  });

  console.log('✅ Sample employees created');

  // Initialize leave balances for all active employees for current year
  const activeEmployees = await prisma.employee.findMany({
    where: { employmentStatus: 'ACTIVE' },
    select: { id: true },
  });

  for (const emp of activeEmployees) {
    for (const lt of leaveTypes) {
      await prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveType_year: {
            employeeId: emp.id,
            leaveType: lt.name,
            year: currentYear,
          },
        },
        update: { totalDays: lt.maxDays },
        create: {
          employeeId: emp.id,
          leaveType: lt.name,
          totalDays: lt.maxDays,
          usedDays: 0,
          pendingDays: 0,
          year: currentYear,
        },
      });
    }
  }

  console.log('✅ Leave balances initialized');

  console.log('🎉 Database seed completed successfully!');
  console.log('');
  console.log('📋 Default login credentials:');
  console.log('   Super Admin: admin@company.com / admin123');
  console.log('   HR Admin: hr@company.com / admin123');
  console.log('   HR Manager: priya.sharma@company.com / admin123');
  console.log('   Manager: manager@company.com / admin123');
  console.log('   CTO: rajesh.kumar@company.com / admin123');
  console.log('   Operations Manager: karan.gupta@company.com / admin123');
  console.log('   Employees: amit.patel@company.com, sneha.singh@company.com, vikram.mehta@company.com, anjali.reddy@company.com / admin123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });