'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { employeeApi } from '@/lib/api';
import { DashboardStats } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/utils';
import {
  Users,
  CheckCircle,
  XCircle,
  Calendar,
  Cake,
  DollarSign,
  TrendingUp,
  Building2,
  Clock,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await employeeApi.getDashboardStats();
        setStats(response.data);
      } catch (error) {
        console.error('Failed to fetch dashboard stats:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (user?.role !== 'EMPLOYEE') {
      fetchStats();
    } else {
      setIsLoading(false);
    }
  }, [user]);

  const kpiCards = [
    {
      title: 'Total Employees',
      value: stats?.kpis.totalEmployees || 0,
      icon: Users,
      color: 'bg-blue-500',
      iconColor: 'text-blue-600',
    },
    {
      title: 'Present Today',
      value: stats?.kpis.presentToday || 0,
      icon: CheckCircle,
      color: 'bg-green-500',
      iconColor: 'text-green-600',
    },
    {
      title: 'Absent Today',
      value: stats?.kpis.absentToday || 0,
      icon: XCircle,
      color: 'bg-red-500',
      iconColor: 'text-red-600',
    },
    {
      title: 'On Leave Today',
      value: stats?.kpis.onLeaveToday || 0,
      icon: Calendar,
      color: 'bg-purple-500',
      iconColor: 'text-purple-600',
    },
    {
      title: 'Upcoming Birthdays',
      value: stats?.kpis.upcomingBirthdays || 0,
      icon: Cake,
      color: 'bg-pink-500',
      iconColor: 'text-pink-600',
    },
    {
      title: 'Payroll This Month',
      value: formatCurrency(stats?.charts.payrollSummary.totalNetPay || 0),
      icon: DollarSign,
      color: 'bg-emerald-500',
      iconColor: 'text-emerald-600',
    },
  ];

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  // Employee view - show personal info
  if (user?.role === 'EMPLOYEE') {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user.employee?.firstName}!</h1>
            <p className="text-gray-500 mt-1">Here's your personal overview</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">My Attendance</CardTitle>
                <Clock className="h-4 w-4 text-gray-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">--</div>
                <p className="text-xs text-gray-500">Days present this month</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leave Balance</CardTitle>
                <Calendar className="h-4 w-4 text-gray-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">--</div>
                <p className="text-xs text-gray-500">Days remaining</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Latest Payslip</CardTitle>
                <DollarSign className="h-4 w-4 text-gray-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">--</div>
                <p className="text-xs text-gray-500">Net payable</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-4 flex-wrap">
              <a href="/attendance/check-in" className="btn-primary">Check In</a>
              <a href="/leave/apply" className="btn-secondary">Apply Leave</a>
              <a href="/payslips" className="btn-secondary">View Payslips</a>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-500 mt-1">Overview of your organization</p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {kpiCards.map((kpi, index) => {
            const Icon = kpi.icon;
            return (
              <Card key={index}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{kpi.title}</CardTitle>
                  <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center', kpi.color)}>
                    <Icon className={cn('h-5 w-5 text-white', kpi.iconColor)} />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{kpi.value}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Department wise employees */}
          <Card>
            <CardHeader>
              <CardTitle>Employees by Department</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats?.charts.departmentWiseEmployees || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Attendance trends */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={Object.entries(stats?.charts.attendanceTrends || {}).map(([name, value]) => ({ name, value }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                    >
                      {Object.keys(stats?.charts.attendanceTrends || {}).map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Payroll Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Payroll Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Total Gross Earnings</p>
                <p className="text-2xl font-bold">{formatCurrency(stats?.charts.payrollSummary.totalGrossEarnings || 0)}</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Total Deductions</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(stats?.charts.payrollSummary.totalDeductions || 0)}</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Total Net Pay</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(stats?.charts.payrollSummary.totalNetPay || 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Birthdays */}
        {stats?.upcomingBirthdays && stats.upcomingBirthdays.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Birthdays</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {stats.upcomingBirthdays.map((emp) => (
                  <div key={emp.id} className="p-3 bg-gray-50 rounded-lg flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-pink-100 flex items-center justify-center">
                      <span className="text-pink-700 font-medium text-sm">{emp.firstName[0]}{emp.lastName[0]}</span>
                    </div>
                    <div>
                      <p className="font-medium text-sm">{emp.firstName} {emp.lastName}</p>
                      <p className="text-xs text-gray-500">{new Date(emp.dateOfBirth).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Payroll Status */}
        <Card>
          <CardHeader>
            <CardTitle>Payroll Status This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              {Object.entries(stats?.kpis.payrollStatus || {}).map(([status, count]) => (
                <Badge key={status} variant="status" status={status} className="text-sm px-3 py-1">
                  {status}: {count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { cn } from '@/lib/utils';