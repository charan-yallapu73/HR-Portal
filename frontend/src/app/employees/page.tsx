'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { employeeApi, departmentApi } from '@/lib/api';
import { Employee, Department, Designation } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatDate, getStatusColor, getInitials, cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search, Edit, Trash2, FileText, Eye, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const employeeSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  mobile: z.string().min(10, 'Mobile number is required'),
  address: z.string().optional(),
  dateOfBirth: z.string().optional(),
  joiningDate: z.string().min(1, 'Joining date is required'),
  departmentId: z.string().min(1, 'Department is required'),
  designationId: z.string().min(1, 'Designation is required'),
  reportingManagerId: z.string().optional(),
  salaryStructureId: z.string().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional(),
});

type EmployeeForm = z.infer<typeof employeeSchema>;

export default function EmployeesPage() {
  const { hasRole } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [managers, setManagers] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [viewEmployee, setViewEmployee] = useState<Employee | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    setValue,
    watch,
  } = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      mobile: '',
      address: '',
      dateOfBirth: '',
      joiningDate: '',
      departmentId: '',
      designationId: '',
      reportingManagerId: '',
      salaryStructureId: '',
      password: 'Welcome@123',
    },
  });

  // Set default joining date on mount
  useEffect(() => {
    reset({ ...resetValues, joiningDate: new Date().toISOString().split('T')[0] });
  }, []);

  const resetValues = {
    firstName: '',
    lastName: '',
    email: '',
    mobile: '',
    address: '',
    dateOfBirth: '',
    joiningDate: '',
    departmentId: '',
    designationId: '',
    reportingManagerId: '',
    salaryStructureId: '',
    password: 'Welcome@123',
  };

  useEffect(() => {
    fetchEmployees();
    fetchDepartments();
    fetchDesignations();
    fetchManagers();
  }, [page, search]);

  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      const response = await employeeApi.getAll({ page, limit: 10, search });
      setEmployees(response.data.employees);
      setTotalPages(response.data.pagination.totalPages);
      setTotal(response.data.pagination.total);
    } catch (error) {
      toast.error('Failed to fetch employees');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await departmentApi.getDepartments();
      setDepartments(response.data.departments);
    } catch (error) {
      console.error('Failed to fetch departments:', error);
    }
  };

  const fetchDesignations = async () => {
    try {
      const response = await departmentApi.getDesignations();
      setDesignations(response.data.designations);
    } catch (error) {
      console.error('Failed to fetch designations:', error);
    }
  };

  const fetchManagers = async () => {
    try {
      const response = await employeeApi.getAll({ limit: 100 });
      setManagers(response.data.employees);
    } catch (error) {
      console.error('Failed to fetch managers:', error);
    }
  };

  const onSubmit = async (data: EmployeeForm) => {
    try {
      if (editingEmployee) {
        await employeeApi.update(editingEmployee.id, data);
        toast.success('Employee updated successfully');
      } else {
        await employeeApi.create(data);
        toast.success('Employee created successfully');
      }
      setShowModal(false);
      setEditingEmployee(null);
      reset();
      fetchEmployees();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to save employee');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to terminate this employee?')) return;
    try {
      await employeeApi.delete(id);
      toast.success('Employee terminated');
      fetchEmployees();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to terminate employee');
    }
  };

  const handleEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    reset({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      mobile: employee.mobile,
      address: employee.address || '',
      dateOfBirth: employee.dateOfBirth ? employee.dateOfBirth.split('T')[0] : '',
      joiningDate: employee.joiningDate.split('T')[0],
      departmentId: employee.departmentId,
      designationId: employee.designationId,
      reportingManagerId: employee.reportingManagerId || '',
      salaryStructureId: employee.salaryStructureId || '',
      password: '',
    });
    setShowModal(true);
  };

  const handleView = (employee: Employee) => {
    setViewEmployee(employee);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingEmployee(null);
    reset();
  };

  const canManage = hasRole(['SUPER_ADMIN', 'HR_ADMIN']);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
            <p className="text-gray-500 mt-1">Manage employee records</p>
          </div>
          {canManage && (
            <Button onClick={() => { setEditingEmployee(null); reset(resetValues); setShowModal(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Employee
            </Button>
          )}
        </div>

        {/* Search and Filter */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search employees..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="pl-10"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Employee Table */}
        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Joining Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                    </TableCell>
                  </TableRow>
                ) : employees.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No employees found
                    </TableCell>
                  </TableRow>
                ) : (
                  employees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <span className="text-blue-700 font-medium">{getInitials(`${employee.firstName} ${employee.lastName}`)}</span>
                          </div>
                          <div>
                            <p className="font-medium">{employee.firstName} {employee.lastName}</p>
                            <p className="text-sm text-gray-500">{employee.employeeCode}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{employee.email}</p>
                        <p className="text-sm text-gray-500">{employee.mobile}</p>
                      </TableCell>
                      <TableCell>{employee.department?.name || 'N/A'}</TableCell>
                      <TableCell>{employee.designation?.name || 'N/A'}</TableCell>
                      <TableCell>{formatDate(employee.joiningDate)}</TableCell>
                      <TableCell>
                        <Badge variant="status" status={employee.employmentStatus} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleView(employee)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          {canManage && (
                            <>
                              <Button variant="ghost" size="sm" onClick={() => handleEdit(employee)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleDelete(employee.id)} className="text-red-600 hover:text-red-700">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-4 border-t">
                <p className="text-sm text-gray-500">
                  Showing {(page - 1) * 10 + 1} to {Math.min(page * 10, total)} of {total} employees
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page + 1)}
                    disabled={page === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-xl font-semibold">{editingEmployee ? 'Edit Employee' : 'Add Employee'}</h2>
              <button onClick={handleCloseModal} className="text-gray-500 hover:text-gray-700">
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Input label="First Name" {...register('firstName')} error={errors.firstName?.message} />
                <Input label="Last Name" {...register('lastName')} error={errors.lastName?.message} />
                <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
                <Input label="Mobile" {...register('mobile')} error={errors.mobile?.message} />
                <Input label="Address" {...register('address')} />
                <Input label="Date of Birth" type="date" {...register('dateOfBirth')} />
                <Input label="Joining Date" type="date" {...register('joiningDate')} error={errors.joiningDate?.message} />
                <Select
                  label="Department"
                  options={departments.map(d => ({ value: d.id, label: d.name }))}
                  {...register('departmentId')}
                  error={errors.departmentId?.message}
                  placeholder="Select department"
                />
                <Select
                  label="Designation"
                  options={designations.map(d => ({ value: d.id, label: d.name }))}
                  {...register('designationId')}
                  error={errors.designationId?.message}
                  placeholder="Select designation"
                />
                <Select
                  label="Reporting Manager"
                  options={managers.map(m => ({ value: m.id, label: `${m.employeeCode} - ${m.firstName} ${m.lastName}` }))}
                  {...register('reportingManagerId')}
                  placeholder="Select manager (optional)"
                />
                <Select
                  label="Salary Structure"
                  options={[]} // Will be populated from payroll API
                  {...register('salaryStructureId')}
                  placeholder="Select salary structure (optional)"
                />
                {!editingEmployee && (
                  <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
                )}
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={handleCloseModal}>Cancel</Button>
                <Button type="submit" isLoading={isLoading}>
                  {editingEmployee ? 'Update' : 'Create'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-xl font-semibold">Employee Details</h2>
              <button onClick={() => setViewEmployee(null)} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center">
                  <span className="text-blue-700 font-medium text-xl">{getInitials(`${viewEmployee.firstName} ${viewEmployee.lastName}`)}</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold">{viewEmployee.firstName} {viewEmployee.lastName}</h3>
                  <p className="text-gray-500">{viewEmployee.employeeCode}</p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2 border-t pt-4">
                <div><p className="text-sm text-gray-500">Email</p><p>{viewEmployee.email}</p></div>
                <div><p className="text-sm text-gray-500">Mobile</p><p>{viewEmployee.mobile}</p></div>
                <div><p className="text-sm text-gray-500">Department</p><p>{viewEmployee.department?.name}</p></div>
                <div><p className="text-sm text-gray-500">Designation</p><p>{viewEmployee.designation?.name}</p></div>
                <div><p className="text-sm text-gray-500">Joining Date</p><p>{formatDate(viewEmployee.joiningDate)}</p></div>
                <div><p className="text-sm text-gray-500">Status</p><p><Badge variant="status" status={viewEmployee.employmentStatus} /></p></div>
                {viewEmployee.reportingManager && (
                  <div><p className="text-sm text-gray-500">Reporting Manager</p><p>{viewEmployee.reportingManager.firstName} {viewEmployee.reportingManager.lastName}</p></div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}