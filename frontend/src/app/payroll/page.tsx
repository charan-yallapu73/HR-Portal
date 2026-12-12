'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { payrollApi } from '@/lib/api';
import { Payroll, SalaryStructure } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate, getStatusColor, cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, DollarSign, FileText, Download, Mail, Loader2, ChevronLeft, ChevronRight, Eye, Settings } from 'lucide-react';
import toast from 'react-hot-toast';

const salaryStructureSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  basicSalary: z.number().min(0, 'Basic salary must be positive'),
  hra: z.number().min(0),
  specialAllowance: z.number().min(0),
  travelAllowance: z.number().min(0),
  pf: z.number().min(0).optional(),
  esi: z.number().min(0).optional(),
  professionalTax: z.number().min(0).optional(),
  loanDeduction: z.number().min(0).optional(),
});

type SalaryStructureForm = z.infer<typeof salaryStructureSchema>;

const payrollGenerateSchema = z.object({
  month: z.number().min(1).max(12),
  year: z.number().min(2020).max(2030),
  employeeIds: z.array(z.string()).optional(),
});

type PayrollGenerateForm = z.infer<typeof payrollGenerateSchema>;

export default function PayrollPage() {
  const { hasRole } = useAuth();
  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [salaryStructures, setSalaryStructures] = useState<SalaryStructure[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'payroll' | 'structures'>('payroll');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showStructureModal, setShowStructureModal] = useState(false);
  const [editingStructure, setEditingStructure] = useState<SalaryStructure | null>(null);
  const [viewPayroll, setViewPayroll] = useState<Payroll | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<any>(null);
  const [currentMonth, setCurrentMonth] = useState(0);
  const [currentYear, setCurrentYear] = useState(0);

  // Initialize current month/year on mount
  useEffect(() => {
    const now = new Date();
    setCurrentMonth(now.getMonth() + 1);
    setCurrentYear(now.getFullYear());
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    setValue,
    watch,
  } = useForm<SalaryStructureForm>({
    resolver: zodResolver(salaryStructureSchema),
    defaultValues: {
      name: '',
      basicSalary: 0,
      hra: 0,
      specialAllowance: 0,
      travelAllowance: 0,
      pf: 0,
      esi: 0,
      professionalTax: 0,
      loanDeduction: 0,
    },
  });

  const {
    register: genRegister,
    handleSubmit: genHandleSubmit,
    reset: genReset,
    formState: { errors: genErrors },
  } = useForm<PayrollGenerateForm>({
    resolver: zodResolver(payrollGenerateSchema),
    defaultValues: {
      month: currentMonth,
      year: currentYear,
    },
  });

  useEffect(() => {
    fetchSalaryStructures();
    if (activeTab === 'payroll') {
      fetchPayrolls();
      fetchPayrollSummary();
    }
  }, [activeTab, page]);

  const fetchSalaryStructures = async () => {
    try {
      const response = await payrollApi.getSalaryStructures();
      setSalaryStructures(response.data.salaryStructures);
    } catch (error) {
      console.error('Failed to fetch salary structures:', error);
    }
  };

  const fetchPayrolls = async () => {
    setIsLoading(true);
    try {
      const response = await payrollApi.getAll({ page, limit: 20 });
      setPayrolls(response.data.payroll);
      setTotalPages(response.data.pagination.totalPages);
    } catch (error) {
      toast.error('Failed to fetch payroll');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPayrollSummary = async () => {
    try {
      const response = await payrollApi.getSummary({ month: currentMonth, year: currentYear });
      setSummary(response.data);
    } catch (error) {
      console.error('Failed to fetch payroll summary:', error);
    }
  };

  const onGenerateSubmit = async (data: PayrollGenerateForm) => {
    try {
      await payrollApi.generatePayroll(data);
      toast.success('Payroll generated successfully');
      setShowGenerateModal(false);
      genReset();
      fetchPayrolls();
      fetchPayrollSummary();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to generate payroll');
    }
  };

  const onStructureSubmit = async (data: SalaryStructureForm) => {
    try {
      if (editingStructure) {
        await payrollApi.updateSalaryStructure(editingStructure.id, data);
        toast.success('Salary structure updated');
      } else {
        await payrollApi.createSalaryStructure(data);
        toast.success('Salary structure created');
      }
      setShowStructureModal(false);
      setEditingStructure(null);
      reset();
      fetchSalaryStructures();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to save salary structure');
    }
  };

  const handleGeneratePayslip = async (payrollId: string) => {
    try {
      await payrollApi.generatePayslip(payrollId);
      toast.success('Payslip generated');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to generate payslip');
    }
  };

  const handleDownloadPayslip = async (payrollId: string) => {
    try {
      const response = await payrollApi.downloadPayslip(payrollId);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payslip_${payrollId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Failed to download payslip');
    }
  };

  const handleEmailPayslip = async (payrollId: string) => {
    try {
      await payrollApi.emailPayslip(payrollId);
      toast.success('Payslip emailed');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to email payslip');
    }
  };

  const handleDeleteStructure = async (id: string) => {
    if (!confirm('Are you sure you want to deactivate this salary structure?')) return;
    try {
      await payrollApi.deleteSalaryStructure(id);
      toast.success('Salary structure deactivated');
      fetchSalaryStructures();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to deactivate');
    }
  };

  const handleEditStructure = (structure: SalaryStructure) => {
    setEditingStructure(structure);
    reset({
      name: structure.name,
      basicSalary: structure.basicSalary,
      hra: structure.hra,
      specialAllowance: structure.specialAllowance,
      travelAllowance: structure.travelAllowance,
      pf: structure.pf,
      esi: structure.esi,
      professionalTax: structure.professionalTax,
      loanDeduction: structure.loanDeduction,
    });
    setShowStructureModal(true);
  };

  const getStatusBadge = (status: string) => {
    return <Badge variant="status" status={status}>{status}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Payroll Management</h1>
            <p className="text-gray-500 mt-1">Manage payroll and salary structures</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b">
          <button
            onClick={() => { setActiveTab('payroll'); setPage(1); }}
            className={cn(
              'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'payroll' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            Payroll Records
          </button>
          <button
            onClick={() => { setActiveTab('structures'); }}
            className={cn(
              'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'structures' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            Salary Structures
          </button>
        </div>

        {activeTab === 'payroll' && (
          <>
            {/* Summary Cards */}
            {summary && (
              <div className="grid gap-4 md:grid-cols-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Total Employees</p>
                        <p className="text-2xl font-bold">{summary.summary.totalEmployees}</p>
                      </div>
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <DollarSign className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Total Gross Earnings</p>
                        <p className="text-2xl font-bold">{formatCurrency(summary.summary.totalGrossEarnings)}</p>
                      </div>
                      <div className="p-3 bg-green-100 rounded-lg">
                        <DollarSign className="h-6 w-6 text-green-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Total Deductions</p>
                        <p className="text-2xl font-bold text-red-600">{formatCurrency(summary.summary.totalDeductions)}</p>
                      </div>
                      <div className="p-3 bg-red-100 rounded-lg">
                        <DollarSign className="h-6 w-6 text-red-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">Total Net Pay</p>
                        <p className="text-2xl font-bold text-green-600">{formatCurrency(summary.summary.totalNetPay)}</p>
                      </div>
                      <div className="p-3 bg-emerald-100 rounded-lg">
                        <DollarSign className="h-6 w-6 text-emerald-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Generate Payroll Button */}
            <div className="flex justify-end">
              <Button onClick={() => { genReset(); setShowGenerateModal(true); }}>
                <Plus className="h-4 w-4 mr-2" />
                Generate Payroll
              </Button>
            </div>

            {/* Payroll Table */}
            <Card>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Month/Year</TableHead>
                      <TableHead>Working Days</TableHead>
                      <TableHead>Present Days</TableHead>
                      <TableHead>Gross Earnings</TableHead>
                      <TableHead>Total Deductions</TableHead>
                      <TableHead>Net Pay</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                        </TableCell>
                      </TableRow>
                    ) : payrolls.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                          No payroll records found
                        </TableCell>
                      </TableRow>
                    ) : (
                      payrolls.map((payroll) => (
                        <TableRow key={payroll.id}>
                          <TableCell>
                            {payroll.employee ? (
                              <>
                                <p className="font-medium">{payroll.employee.firstName} {payroll.employee.lastName}</p>
                                <p className="text-sm text-gray-500">{payroll.employee.employeeCode}</p>
                              </>
                            ) : 'N/A'}
                          </TableCell>
                          <TableCell>{payroll.month}/{payroll.year}</TableCell>
                          <TableCell>{payroll.workingDays}</TableCell>
                          <TableCell>{payroll.presentDays}</TableCell>
                          <TableCell>{formatCurrency(payroll.grossEarnings)}</TableCell>
                          <TableCell className="text-red-600">{formatCurrency(payroll.totalDeductions)}</TableCell>
                          <TableCell className="font-bold text-green-600">{formatCurrency(payroll.netPay)}</TableCell>
                          <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="sm" onClick={() => handleGeneratePayslip(payroll.id)}>
                                <FileText className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleDownloadPayslip(payroll.id)}>
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleEmailPayslip(payroll.id)}>
                                <Mail className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setViewPayroll(payroll)}>
                                <Eye className="h-4 w-4" />
                              </Button>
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
                    <p className="text-sm text-gray-500">Page {page} of {totalPages}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page === 1}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={page === totalPages}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {activeTab === 'structures' && (
          <>
            <div className="flex justify-end">
              <Button onClick={() => { setEditingStructure(null); reset(); setShowStructureModal(true); }}>
                <Plus className="h-4 w-4 mr-2" />
                Add Salary Structure
              </Button>
            </div>

            <Card>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Basic Salary</TableHead>
                      <TableHead>HRA</TableHead>
                      <TableHead>Special Allowance</TableHead>
                      <TableHead>Travel Allowance</TableHead>
                      <TableHead>PF</TableHead>
                      <TableHead>ESI</TableHead>
                      <TableHead>Prof. Tax</TableHead>
                      <TableHead>Loan Deduction</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {salaryStructures.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center py-8 text-gray-500">
                          No salary structures found
                        </TableCell>
                      </TableRow>
                    ) : (
                      salaryStructures.map((structure) => (
                        <TableRow key={structure.id}>
                          <TableCell className="font-medium">{structure.name}</TableCell>
                          <TableCell>{formatCurrency(structure.basicSalary)}</TableCell>
                          <TableCell>{formatCurrency(structure.hra)}</TableCell>
                          <TableCell>{formatCurrency(structure.specialAllowance)}</TableCell>
                          <TableCell>{formatCurrency(structure.travelAllowance)}</TableCell>
                          <TableCell>{formatCurrency(structure.pf)}</TableCell>
                          <TableCell>{formatCurrency(structure.esi)}</TableCell>
                          <TableCell>{formatCurrency(structure.professionalTax)}</TableCell>
                          <TableCell>{formatCurrency(structure.loanDeduction)}</TableCell>
                          <TableCell>
                            <Badge variant="status" status={structure.isActive ? 'ACTIVE' : 'TERMINATED'} />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="sm" onClick={() => handleEditStructure(structure)}>
                                <Settings className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleDeleteStructure(structure.id)} className="text-red-600 hover:text-red-700">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}

        {/* Generate Payroll Modal */}
        {showGenerateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">Generate Payroll</h2>
                <button onClick={() => setShowGenerateModal(false)} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <form onSubmit={genHandleSubmit(onGenerateSubmit)} className="p-4 space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Select
                    label="Month"
                    options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: new Date(2024, i).toLocaleString('default', { month: 'long' }) }))}
                    {...genRegister('month')}
                    error={genErrors.month?.message}
                    placeholder="Select month"
                  />
                  <Input label="Year" type="number" {...genRegister('year', { valueAsNumber: true })} error={genErrors.year?.message} />
                </div>
                <p className="text-sm text-gray-500">Leave employee IDs empty to generate for all active employees</p>
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={() => setShowGenerateModal(false)}>Cancel</Button>
                  <Button type="submit" isLoading={isLoading}>Generate</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Salary Structure Modal */}
        {showStructureModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">{editingStructure ? 'Edit Salary Structure' : 'Add Salary Structure'}</h2>
                <button onClick={() => { setShowStructureModal(false); setEditingStructure(null); }} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <form onSubmit={handleSubmit(onStructureSubmit)} className="p-4 space-y-4">
                <Input label="Structure Name" {...register('name')} error={errors.name?.message} />
                <div className="grid gap-4 md:grid-cols-2">
                  <Input label="Basic Salary" type="number" {...register('basicSalary', { valueAsNumber: true })} error={errors.basicSalary?.message} />
                  <Input label="HRA" type="number" {...register('hra', { valueAsNumber: true })} error={errors.hra?.message} />
                  <Input label="Special Allowance" type="number" {...register('specialAllowance', { valueAsNumber: true })} error={errors.specialAllowance?.message} />
                  <Input label="Travel Allowance" type="number" {...register('travelAllowance', { valueAsNumber: true })} error={errors.travelAllowance?.message} />
                </div>
                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-900 mb-3">Deductions</h4>
                  <div className="grid gap-4 md:grid-cols-4">
                    <Input label="PF" type="number" {...register('pf', { valueAsNumber: true })} />
                    <Input label="ESI" type="number" {...register('esi', { valueAsNumber: true })} />
                    <Input label="Professional Tax" type="number" {...register('professionalTax', { valueAsNumber: true })} />
                    <Input label="Loan Deduction" type="number" {...register('loanDeduction', { valueAsNumber: true })} />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={() => { setShowStructureModal(false); setEditingStructure(null); }}>Cancel</Button>
                  <Button type="submit" isLoading={isLoading}>{editingStructure ? 'Update' : 'Create'}</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Payroll Modal */}
        {viewPayroll && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">Payroll Details</h2>
                <button onClick={() => setViewPayroll(null)} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid gap-4 md:grid-cols-2 border-b pb-4">
                  <div><p className="text-sm text-gray-500">Employee</p><p className="font-medium">{viewPayroll.employee?.firstName} {viewPayroll.employee?.lastName} ({viewPayroll.employee?.employeeCode})</p></div>
                  <div><p className="text-sm text-gray-500">Period</p><p>{viewPayroll.month}/{viewPayroll.year}</p></div>
                  <div><p className="text-sm text-gray-500">Working Days</p><p>{viewPayroll.workingDays}</p></div>
                  <div><p className="text-sm text-gray-500">Present Days</p><p>{viewPayroll.presentDays}</p></div>
                  <div><p className="text-sm text-gray-500">Absent Days</p><p>{viewPayroll.absentDays}</p></div>
                  <div><p className="text-sm text-gray-500">Leave Days</p><p>{viewPayroll.leaveDays}</p></div>
                  <div><p className="text-sm text-gray-500">Status</p><p><Badge variant="status" status={viewPayroll.status} /></p></div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Earnings</h4>
                  <div className="grid gap-4 md:grid-cols-4">
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Basic</p><p className="font-bold">{formatCurrency(viewPayroll.basicEarnings)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">HRA</p><p className="font-bold">{formatCurrency(viewPayroll.hraEarnings)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Special Allowance</p><p className="font-bold">{formatCurrency(viewPayroll.specialAllowanceEarnings)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Travel Allowance</p><p className="font-bold">{formatCurrency(viewPayroll.travelAllowanceEarnings)}</p></div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-900 mb-3">Deductions</h4>
                  <div className="grid gap-4 md:grid-cols-4">
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">PF</p><p className="font-bold text-red-600">{formatCurrency(viewPayroll.pfDeduction)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">ESI</p><p className="font-bold text-red-600">{formatCurrency(viewPayroll.esiDeduction)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Professional Tax</p><p className="font-bold text-red-600">{formatCurrency(viewPayroll.professionalTaxDeduction)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Loan Deduction</p><p className="font-bold text-red-600">{formatCurrency(viewPayroll.loanDeductionAmount)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Late Deductions</p><p className="font-bold text-red-600">{formatCurrency(viewPayroll.lateDeductions)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Leave Deductions</p><p className="font-bold text-red-600">{formatCurrency(viewPayroll.leaveDeductions)}</p></div>
                  </div>
                </div>

                <div className="border-t pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Gross Earnings</p>
                    <p className="font-bold text-xl">{formatCurrency(viewPayroll.grossEarnings)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Total Deductions</p>
                    <p className="font-bold text-red-600 text-xl">{formatCurrency(viewPayroll.totalDeductions)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Net Pay</p>
                    <p className="font-bold text-green-600 text-2xl">{formatCurrency(viewPayroll.netPay)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

import { Trash2 } from 'lucide-react';