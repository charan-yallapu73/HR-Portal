'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { payrollApi } from '@/lib/api';
import { Payslip } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDate, cn } from '@/lib/utils';
import { Download, Mail, Eye, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PayslipsPage() {
  const { user } = useAuth();
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [viewPayslip, setViewPayslip] = useState<Payslip | null>(null);

  useEffect(() => {
    fetchPayslips();
  }, [page]);

  const fetchPayslips = async () => {
    setIsLoading(true);
    try {
      const response = await payrollApi.getPayslipHistory({ employeeId: user?.employee?.id });
      // The API returns paginated, but we'll handle it client-side for simplicity
      setPayslips(response.data.payslips || []);
      setTotalPages(1);
    } catch (error) {
      toast.error('Failed to fetch payslips');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async (payrollId: string) => {
    try {
      const response = await payrollApi.downloadPayslip(payrollId);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payslip_${payrollId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Payslip downloaded');
    } catch (error) {
      toast.error('Failed to download payslip');
    }
  };

  const handleEmail = async (payrollId: string) => {
    try {
      await payrollApi.emailPayslip(payrollId);
      toast.success('Payslip emailed successfully');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to email payslip');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Payslips</h1>
          <p className="text-gray-500 mt-1">View and download your payslips</p>
        </div>

        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month/Year</TableHead>
                  <TableHead>Gross Earnings</TableHead>
                  <TableHead>Total Deductions</TableHead>
                  <TableHead>Net Pay</TableHead>
                  <TableHead>Generated On</TableHead>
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
                ) : payslips.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No payslips found
                    </TableCell>
                  </TableRow>
                ) : (
                  payslips.map((payslip) => (
                    <TableRow key={payslip.id}>
                      <TableCell>
                        {payslip.payroll ? `${payslip.payroll.month}/${payslip.payroll.year}` : 'N/A'}
                      </TableCell>
                      <TableCell>
                        {payslip.payroll ? formatCurrency(payslip.payroll.grossEarnings) : 'N/A'}
                      </TableCell>
                      <TableCell className="text-red-600">
                        {payslip.payroll ? formatCurrency(payslip.payroll.totalDeductions) : 'N/A'}
                      </TableCell>
                      <TableCell className="font-bold text-green-600">
                        {payslip.payroll ? formatCurrency(payslip.payroll.netPay) : 'N/A'}
                      </TableCell>
                      <TableCell>{formatDate(payslip.generatedAt)}</TableCell>
                      <TableCell>
                        <Badge variant="status" status={payslip.isEmailed ? 'APPROVED' : 'PENDING'}>
                          {payslip.isEmailed ? 'Emailed' : 'Generated'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {payslip.pdfUrl && (
                            <Button variant="ghost" size="sm" onClick={() => handleDownload(payslip.payrollId)}>
                              <Download className="h-4 w-4" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => handleEmail(payslip.payrollId)}>
                            <Mail className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setViewPayslip(payslip)}>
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

        {/* View Payslip Modal */}
        {viewPayslip && viewPayslip.payroll && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">Payslip - {viewPayslip.payroll.month}/{viewPayslip.payroll.year}</h2>
                <button onClick={() => setViewPayslip(null)} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <div className="p-4 space-y-4">
                {/* Employee Info */}
                <div className="grid gap-4 md:grid-cols-2 border-b pb-4">
                  <div><p className="text-sm text-gray-500">Employee</p><p className="font-medium">{viewPayslip.payroll.employee?.firstName} {viewPayslip.payroll.employee?.lastName}</p></div>
                  <div><p className="text-sm text-gray-500">Employee Code</p><p>{viewPayslip.payroll.employee?.employeeCode}</p></div>
                  <div><p className="text-sm text-gray-500">Department</p><p>{viewPayslip.payroll.employee?.department?.name}</p></div>
                  <div><p className="text-sm text-gray-500">Designation</p><p>{viewPayslip.payroll.employee?.designation?.name}</p></div>
                  <div><p className="text-sm text-gray-500">Period</p><p>{viewPayslip.payroll.month}/{viewPayslip.payroll.year}</p></div>
                  <div><p className="text-sm text-gray-500">Working Days</p><p>{viewPayslip.payroll.workingDays}</p></div>
                  <div><p className="text-sm text-gray-500">Present Days</p><p>{viewPayslip.payroll.presentDays}</p></div>
                  <div><p className="text-sm text-gray-500">Absent Days</p><p>{viewPayslip.payroll.absentDays}</p></div>
                </div>

                {/* Earnings */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Earnings</h4>
                  <div className="grid gap-4 md:grid-cols-4">
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Basic</p><p className="font-bold">{formatCurrency(viewPayslip.payroll.basicEarnings)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">HRA</p><p className="font-bold">{formatCurrency(viewPayslip.payroll.hraEarnings)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Special Allowance</p><p className="font-bold">{formatCurrency(viewPayslip.payroll.specialAllowanceEarnings)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Travel Allowance</p><p className="font-bold">{formatCurrency(viewPayslip.payroll.travelAllowanceEarnings)}</p></div>
                  </div>
                </div>

                {/* Deductions */}
                <div className="border-t pt-4">
                  <h4 className="font-medium text-gray-900 mb-3">Deductions</h4>
                  <div className="grid gap-4 md:grid-cols-4">
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">PF</p><p className="font-bold text-red-600">{formatCurrency(viewPayslip.payroll.pfDeduction)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">ESI</p><p className="font-bold text-red-600">{formatCurrency(viewPayslip.payroll.esiDeduction)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Professional Tax</p><p className="font-bold text-red-600">{formatCurrency(viewPayslip.payroll.professionalTaxDeduction)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Loan Deduction</p><p className="font-bold text-red-600">{formatCurrency(viewPayslip.payroll.loanDeductionAmount)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Late Deductions</p><p className="font-bold text-red-600">{formatCurrency(viewPayslip.payroll.lateDeductions)}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">Leave Deductions</p><p className="font-bold text-red-600">{formatCurrency(viewPayslip.payroll.leaveDeductions)}</p></div>
                  </div>
                </div>

                {/* Summary */}
                <div className="border-t pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Gross Earnings</p>
                    <p className="font-bold text-xl">{formatCurrency(viewPayslip.payroll.grossEarnings)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Total Deductions</p>
                    <p className="font-bold text-red-600 text-xl">{formatCurrency(viewPayslip.payroll.totalDeductions)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Net Pay</p>
                    <p className="font-bold text-green-600 text-2xl">{formatCurrency(viewPayslip.payroll.netPay)}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 border-t pt-4">
                  <Button onClick={() => handleDownload(viewPayslip.payrollId)}>
                    <Download className="h-4 w-4 mr-2" />
                    Download PDF
                  </Button>
                  <Button variant="outline" onClick={() => handleEmail(viewPayslip.payrollId)}>
                    <Mail className="h-4 w-4 mr-2" />
                    Email Payslip
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}