'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { leaveApi } from '@/lib/api';
import { LeaveRequest, LeaveBalance, LeaveTypeConfig } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatDate, getStatusColor, cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Calendar, Clock, CheckCircle, XCircle, Loader2, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

const leaveSchema = z.object({
  leaveType: z.string().min(1, 'Leave type is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().min(1, 'Reason is required'),
});

type LeaveForm = z.infer<typeof leaveSchema>;

export default function LeavePage() {
  const { user, hasRole } = useAuth();
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeConfig[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [viewRequest, setViewRequest] = useState<LeaveRequest | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [activeTab, setActiveTab] = useState<'my' | 'all' | 'balance'>('my');

  const canManage = hasRole(['SUPER_ADMIN', 'HR_ADMIN', 'MANAGER']);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
    setValue,
  } = useForm<LeaveForm>({
    resolver: zodResolver(leaveSchema),
    defaultValues: {
      leaveType: '',
      startDate: '',
      endDate: '',
      reason: '',
    },
  });

  // Set default dates on mount
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    reset({ ...resetValues, startDate: today, endDate: today });
  }, []);

  const resetValues = {
    leaveType: '',
    startDate: '',
    endDate: '',
    reason: '',
  };

  useEffect(() => {
    fetchLeaveTypes();
    fetchLeaveBalances();
    if (activeTab === 'my') {
      fetchMyRequests();
    } else if (activeTab === 'all' && canManage) {
      fetchAllRequests();
    }
  }, [activeTab, page]);

  const fetchLeaveTypes = async () => {
    try {
      const response = await leaveApi.getTypes();
      setLeaveTypes(response.data.leaveTypes);
    } catch (error) {
      console.error('Failed to fetch leave types:', error);
    }
  };

  const fetchLeaveBalances = async () => {
    try {
      const response = await leaveApi.getMyBalance();
      setLeaveBalances(response.data.leaveBalances);
    } catch (error) {
      console.error('Failed to fetch leave balances:', error);
    }
  };

  const fetchMyRequests = async () => {
    setIsLoading(true);
    try {
      const response = await leaveApi.getMyRequests({ page, limit: 20 });
      setLeaveRequests(response.data.leaveRequests);
      setTotalPages(response.data.pagination.totalPages);
    } catch (error) {
      toast.error('Failed to fetch leave requests');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAllRequests = async () => {
    setIsLoading(true);
    try {
      const response = await leaveApi.getAll({ page, limit: 20 });
      setLeaveRequests(response.data.leaveRequests);
      setTotalPages(response.data.pagination.totalPages);
    } catch (error) {
      toast.error('Failed to fetch leave requests');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: LeaveForm) => {
    try {
      await leaveApi.apply(data);
      toast.success('Leave request submitted');
      setShowApplyModal(false);
      reset();
      fetchMyRequests();
      fetchLeaveBalances();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to submit leave request');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await leaveApi.approve(id);
      toast.success('Leave request approved');
      if (activeTab === 'all') fetchAllRequests();
      else fetchMyRequests();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to approve');
    }
  };

  const handleReject = async (id: string) => {
    const reason = prompt('Please enter rejection reason:');
    if (!reason) return;
    try {
      await leaveApi.reject(id, reason);
      toast.success('Leave request rejected');
      if (activeTab === 'all') fetchAllRequests();
      else fetchMyRequests();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to reject');
    }
  };

  const handleCancel = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this leave request?')) return;
    try {
      await leaveApi.cancel(id);
      toast.success('Leave request cancelled');
      fetchMyRequests();
      fetchLeaveBalances();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to cancel');
    }
  };

  const getStatusBadge = (status: string) => {
    const icons: Record<string, React.ReactNode> = {
      PENDING: <Clock className="h-3 w-3 mr-1" />,
      APPROVED: <CheckCircle className="h-3 w-3 mr-1" />,
      REJECTED: <XCircle className="h-3 w-3 mr-1" />,
      CANCELLED: <XCircle className="h-3 w-3 mr-1" />,
    };
    return (
      <Badge variant="status" status={status}>
        {icons[status]} {status}
      </Badge>
    );
  };

  const getLeaveTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      CASUAL: 'bg-blue-100 text-blue-800',
      SICK: 'bg-green-100 text-green-800',
      EARNED: 'bg-purple-100 text-purple-800',
      LOP: 'bg-red-100 text-red-800',
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Leave Management</h1>
            <p className="text-gray-500 mt-1">Apply and manage leave requests</p>
          </div>
          {activeTab === 'my' && (
            <Button onClick={() => { reset(resetValues); setShowApplyModal(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              Apply Leave
            </Button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b">
          <button
            onClick={() => { setActiveTab('my'); setPage(1); }}
            className={cn(
              'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'my' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            My Requests
          </button>
          {canManage && (
            <button
              onClick={() => { setActiveTab('all'); setPage(1); }}
              className={cn(
                'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                activeTab === 'all' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              )}
            >
              All Requests
            </button>
          )}
          <button
            onClick={() => { setActiveTab('balance'); }}
            className={cn(
              'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
              activeTab === 'balance' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            Leave Balance
          </button>
        </div>

        {activeTab === 'balance' && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {leaveBalances.map((balance) => (
              <Card key={balance.leaveType}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">{balance.leaveType}</p>
                      <p className="text-2xl font-bold">{balance.totalDays} days</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-green-600">Available: {balance.totalDays - balance.usedDays - balance.pendingDays}</p>
                      <p className="text-xs text-gray-500">Used: {balance.usedDays} | Pending: {balance.pendingDays}</p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${((balance.usedDays + balance.pendingDays) / balance.totalDays) * 100}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeTab !== 'balance' && (
          <Card>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Applied On</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                      </TableCell>
                    </TableRow>
                  ) : leaveRequests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                        No leave requests found
                      </TableCell>
                    </TableRow>
                  ) : (
                    leaveRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          {request.employee ? (
                            <>
                              <p className="font-medium">{request.employee.firstName} {request.employee.lastName}</p>
                              <p className="text-sm text-gray-500">{request.employee.employeeCode}</p>
                            </>
                          ) : 'N/A'}
                        </TableCell>
                        <TableCell>
                          <Badge className={getLeaveTypeColor(request.leaveType)}>{request.leaveType}</Badge>
                        </TableCell>
                        <TableCell>
                          {formatDate(request.startDate)} - {formatDate(request.endDate)}
                        </TableCell>
                        <TableCell>{request.totalDays} days</TableCell>
                        <TableCell className="max-w-xs truncate">{request.reason}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell>{formatDate(request.createdAt)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setViewRequest(request)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            {canManage && request.status === 'PENDING' && (
                              <>
                                <Button variant="ghost" size="sm" onClick={() => handleApprove(request.id)} className="text-green-600 hover:text-green-700">
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => handleReject(request.id)} className="text-red-600 hover:text-red-700">
                                  <XCircle className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            {activeTab === 'my' && request.status === 'PENDING' && (
                              <Button variant="ghost" size="sm" onClick={() => handleCancel(request.id)} className="text-gray-600 hover:text-gray-700">
                                <XCircle className="h-4 w-4" />
                              </Button>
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
        )}

        {/* Apply Leave Modal */}
        {showApplyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">Apply Leave</h2>
                <button onClick={() => setShowApplyModal(false)} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-4">
                <Select
                  label="Leave Type"
                  options={leaveTypes.map(lt => ({ value: lt.name, label: `${lt.name} (${lt.maxDays} days/year)` }))}
                  {...register('leaveType')}
                  error={errors.leaveType?.message}
                  placeholder="Select leave type"
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <Input label="Start Date" type="date" {...register('startDate')} error={errors.startDate?.message} />
                  <Input label="End Date" type="date" {...register('endDate')} error={errors.endDate?.message} />
                </div>
                <div>
                  <label className="form-label">Reason</label>
                  <textarea
                    {...register('reason')}
                    rows={3}
                    className="form-input"
                    placeholder="Enter reason for leave"
                  />
                  {errors.reason && <p className="form-error">{errors.reason.message}</p>}
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={() => setShowApplyModal(false)}>Cancel</Button>
                  <Button type="submit" isLoading={isLoading}>Submit</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Request Modal */}
        {viewRequest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">Leave Request Details</h2>
                <button onClick={() => setViewRequest(null)} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span>Employee</span>
                  <span className="font-medium">{viewRequest.employee?.firstName} {viewRequest.employee?.lastName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Leave Type</span>
                  <Badge className={getLeaveTypeColor(viewRequest.leaveType)}>{viewRequest.leaveType}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span>Dates</span>
                  <span>{formatDate(viewRequest.startDate)} - {formatDate(viewRequest.endDate)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Total Days</span>
                  <span>{viewRequest.totalDays} days</span>
                </div>
                <div className="flex items-start justify-between">
                  <span>Reason</span>
                  <span className="text-right max-w-xs">{viewRequest.reason}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Status</span>
                  <span>{getStatusBadge(viewRequest.status)}</span>
                </div>
                {viewRequest.approvedBy && (
                  <div className="flex items-center justify-between">
                    <span>Approved By</span>
                    <span>{viewRequest.approvedBy.firstName} {viewRequest.approvedBy.lastName}</span>
                  </div>
                )}
                {viewRequest.approvedAt && (
                  <div className="flex items-center justify-between">
                    <span>Approved At</span>
                    <span>{formatDate(viewRequest.approvedAt)}</span>
                  </div>
                )}
                {viewRequest.rejectionReason && (
                  <div className="flex items-start justify-between">
                    <span>Rejection Reason</span>
                    <span className="text-right max-w-xs text-red-600">{viewRequest.rejectionReason}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}