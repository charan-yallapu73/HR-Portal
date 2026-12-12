'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { attendanceApi } from '@/lib/api';
import { Attendance, Shift } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { formatDate, formatDateTime, getStatusColor, cn } from '@/lib/utils';
import { Calendar, Clock, CheckCircle, XCircle, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AttendancePage() {
  const { user, hasRole } = useAuth();
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');

  // Initialize selectedDate on mount
  useEffect(() => {
    if (!selectedDate) {
      setSelectedDate(new Date().toISOString().split('T')[0]);
    }
  }, []);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [view, setView] = useState<'my' | 'all' | 'calendar'>('my');

  const canManage = hasRole(['SUPER_ADMIN', 'HR_ADMIN', 'MANAGER']);

  useEffect(() => {
    fetchShifts();
    if (selectedDate) {
      fetchTodayAttendance();
    }
    if (view === 'my') {
      fetchMyAttendance();
    } else if (view === 'all' && canManage) {
      fetchAllAttendance();
    }
  }, [view, page, selectedDate]);

  const fetchShifts = async () => {
    try {
      const response = await attendanceApi.getShifts();
      setShifts(response.data.shifts);
    } catch (error) {
      console.error('Failed to fetch shifts:', error);
    }
  };

  const fetchTodayAttendance = async () => {
    try {
      const response = await attendanceApi.getMyAttendance({
        startDate: selectedDate,
        endDate: selectedDate,
      });
      setTodayAttendance(response.data.attendance[0] || null);
    } catch (error) {
      console.error('Failed to fetch today attendance:', error);
    }
  };

  const fetchMyAttendance = async () => {
    setIsLoading(true);
    try {
      const response = await attendanceApi.getMyAttendance({ page, limit: 20 });
      setAttendance(response.data.attendance);
      setTotalPages(response.data.pagination.totalPages);
    } catch (error) {
      toast.error('Failed to fetch attendance');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAllAttendance = async () => {
    setIsLoading(true);
    try {
      const response = await attendanceApi.getAll({ page, limit: 20 });
      setAttendance(response.data.attendance);
      setTotalPages(response.data.pagination.totalPages);
    } catch (error) {
      toast.error('Failed to fetch attendance');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckIn = async () => {
    setIsCheckingIn(true);
    try {
      await attendanceApi.checkIn();
      toast.success('Checked in successfully');
      fetchTodayAttendance();
      if (view === 'my') fetchMyAttendance();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to check in');
    } finally {
      setIsCheckingIn(false);
    }
  };

  const handleCheckOut = async () => {
    setIsCheckingOut(true);
    try {
      await attendanceApi.checkOut();
      toast.success('Checked out successfully');
      fetchTodayAttendance();
      if (view === 'my') fetchMyAttendance();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to check out');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const icons: Record<string, React.ReactNode> = {
      PRESENT: <CheckCircle className="h-3 w-3 mr-1" />,
      ABSENT: <XCircle className="h-3 w-3 mr-1" />,
      LATE: <Clock className="h-3 w-3 mr-1" />,
      HALF_DAY: <Clock className="h-3 w-3 mr-1" />,
      ON_LEAVE: <Calendar className="h-3 w-3 mr-1" />,
      HOLIDAY: <Calendar className="h-3 w-3 mr-1" />,
    };
    return (
      <Badge variant="status" status={status}>
        {icons[status]} {status.replace('_', ' ')}
      </Badge>
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
            <p className="text-gray-500 mt-1">Track and manage attendance</p>
          </div>
        </div>

        {/* Today's Status Card */}
        <Card>
          <CardHeader>
            <CardTitle>Today's Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Status</p>
                <p className="text-2xl font-bold">
                  {todayAttendance ? getStatusBadge(todayAttendance.status) : (
                    <Badge variant="status" status="ABSENT">Not Marked</Badge>
                  )}
                </p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Check In</p>
                <p className="text-2xl font-bold">
                  {todayAttendance?.checkInTime ? formatDateTime(todayAttendance.checkInTime) : '--:--'}
                </p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Check Out</p>
                <p className="text-2xl font-bold">
                  {todayAttendance?.checkOutTime ? formatDateTime(todayAttendance.checkOutTime) : '--:--'}
                </p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Late Minutes</p>
                <p className="text-2xl font-bold text-red-600">
                  {todayAttendance?.lateMinutes || 0} min
                </p>
              </div>
            </div>

            {/* Check In/Out Buttons */}
            <div className="mt-6 flex gap-4">
              {user?.role === 'EMPLOYEE' && (
                <>
                  {!todayAttendance?.checkInTime ? (
                    <Button onClick={handleCheckIn} isLoading={isCheckingIn} size="lg">
                      <Clock className="h-4 w-4 mr-2" />
                      Check In
                    </Button>
                  ) : !todayAttendance?.checkOutTime ? (
                    <Button onClick={handleCheckOut} variant="secondary" isLoading={isCheckingOut} size="lg">
                      <Clock className="h-4 w-4 mr-2" />
                      Check Out
                    </Button>
                  ) : (
                    <Button variant="outline" disabled size="lg">
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Completed for Today
                    </Button>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* View Tabs */}
        <div className="flex gap-2 border-b">
          <button
            onClick={() => { setView('my'); setPage(1); }}
            className={cn(
              'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
              view === 'my' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            My Attendance
          </button>
          {canManage && (
            <button
              onClick={() => { setView('all'); setPage(1); }}
              className={cn(
                'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                view === 'all' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              )}
            >
              All Records
            </button>
          )}
        </div>

        {/* Attendance Table */}
        <Card>
          <CardContent className="pt-0">
            {view === 'my' && (
              <div className="p-4 border-b">
                <label className="text-sm font-medium text-gray-700">Filter by Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => { setSelectedDate(e.target.value); setPage(1); fetchMyAttendance(); }}
                  className="mt-1 w-full max-w-xs form-input"
                />
              </div>
            )}

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Late (min)</TableHead>
                  <TableHead>Half Day</TableHead>
                  {view === 'all' && <TableHead>Employee</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={view === 'all' ? 7 : 6} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                    </TableCell>
                  </TableRow>
                ) : attendance.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={view === 'all' ? 7 : 6} className="text-center py-8 text-gray-500">
                      No attendance records found
                    </TableCell>
                  </TableRow>
                ) : (
                  attendance.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{formatDate(record.date)}</TableCell>
                      <TableCell>{record.checkInTime ? formatDateTime(record.checkInTime) : '--'}</TableCell>
                      <TableCell>{record.checkOutTime ? formatDateTime(record.checkOutTime) : '--'}</TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell>{record.lateMinutes}</TableCell>
                      <TableCell>{record.isHalfDay ? 'Yes' : 'No'}</TableCell>
                      {view === 'all' && (
                        <TableCell>
                          {record.employee ? (
                            <>
                              <p className="font-medium">{record.employee.firstName} {record.employee.lastName}</p>
                              <p className="text-sm text-gray-500">{record.employee.employeeCode}</p>
                            </>
                          ) : 'N/A'}
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-4 border-t">
                <p className="text-sm text-gray-500">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page + 1)}
                    disabled={page === totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}