'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { departmentApi } from '@/lib/api';
import { Holiday } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2, Calendar, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate } from '@/lib/utils';

const holidaySchema = z.object({
  name: z.string().min(1, 'Holiday name is required'),
  date: z.string().min(1, 'Date is required'),
  isRecurring: z.boolean().optional(),
});

type HolidayForm = z.infer<typeof holidaySchema>;

export default function HolidaysPage() {
  const { hasRole } = useAuth();
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(0);
  const [years, setYears] = useState<number[]>([]);

  const canManage = hasRole(['SUPER_ADMIN', 'HR_ADMIN']);

  // Initialize years array on mount
  useEffect(() => {
    const year = new Date().getFullYear();
    setYears(Array.from({ length: 5 }, (_, i) => year - 2 + i));
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
    setValue,
  } = useForm<HolidayForm>({
    resolver: zodResolver(holidaySchema),
    defaultValues: {
      name: '',
      date: '',
      isRecurring: false,
    },
  });

  // Initialize year and form defaults on mount
  useEffect(() => {
    const year = new Date().getFullYear();
    const today = new Date().toISOString().split('T')[0];
    setSelectedYear(year);
    reset({ ...resetValues, date: today });
  }, []);

  const resetValues = {
    name: '',
    date: '',
    isRecurring: false,
  };

  useEffect(() => {
    fetchHolidays();
  }, [selectedYear]);

  const fetchHolidays = async () => {
    setIsLoading(true);
    try {
      const response = await departmentApi.getHolidays(selectedYear);
      setHolidays(response.data.holidays);
    } catch (error) {
      toast.error('Failed to fetch holidays');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: HolidayForm) => {
    try {
      await departmentApi.createHoliday(data);
      toast.success('Holiday added successfully');
      setShowModal(false);
      reset();
      fetchHolidays();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to add holiday');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this holiday?')) return;
    try {
      await departmentApi.deleteHoliday(id);
      toast.success('Holiday deleted');
      fetchHolidays();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to delete holiday');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Holidays</h1>
            <p className="text-gray-500 mt-1">Manage company holidays</p>
          </div>
          <div className="flex items-center gap-4">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="form-select w-auto"
            >
              {years.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            {canManage && (
              <Button onClick={() => { reset(resetValues); setShowModal(true); }}>
                <Plus className="h-4 w-4 mr-2" />
                Add Holiday
              </Button>
            )}
          </div>
        </div>

        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                    </TableCell>
                  </TableRow>
                ) : holidays.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-gray-500">
                      No holidays found for {selectedYear}
                    </TableCell>
                  </TableRow>
                ) : (
                  holidays.map((holiday) => (
                    <TableRow key={holiday.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span>{formatDate(holiday.date)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{holiday.name}</TableCell>
                      <TableCell>
                        <Badge variant="default" className={holiday.isRecurring ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}>
                          {holiday.isRecurring ? 'Recurring' : 'One-time'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {canManage && (
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(holiday.id)} className="text-red-600 hover:text-red-700">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Add Holiday Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">Add Holiday</h2>
                <button onClick={() => setShowModal(false)} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-4">
                <Input label="Holiday Name" {...register('name')} error={errors.name?.message} />
                <Input label="Date" type="date" {...register('date')} error={errors.date?.message} />
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isRecurring"
                    {...register('isRecurring')}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="isRecurring" className="text-sm text-gray-700">Recurring every year</label>
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={() => setShowModal(false)}>Cancel</Button>
                  <Button type="submit" isLoading={isLoading}>Add Holiday</Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}