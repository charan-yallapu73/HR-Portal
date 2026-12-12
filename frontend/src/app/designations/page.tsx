'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { departmentApi } from '@/lib/api';
import { Designation } from '@/types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Edit, Trash2, Briefcase, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const designationSchema = z.object({
  name: z.string().min(1, 'Designation name is required'),
  description: z.string().optional(),
});

type DesignationForm = z.infer<typeof designationSchema>;

export default function DesignationsPage() {
  const { hasRole } = useAuth();
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingDesignation, setEditingDesignation] = useState<Designation | null>(null);

  const canManage = hasRole(['SUPER_ADMIN', 'HR_ADMIN']);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DesignationForm>({
    resolver: zodResolver(designationSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  useEffect(() => {
    fetchDesignations();
  }, []);

  const fetchDesignations = async () => {
    setIsLoading(true);
    try {
      const response = await departmentApi.getDesignations();
      setDesignations(response.data.designations);
    } catch (error) {
      toast.error('Failed to fetch designations');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: DesignationForm) => {
    try {
      if (editingDesignation) {
        await departmentApi.updateDesignation(editingDesignation.id, data);
        toast.success('Designation updated successfully');
      } else {
        await departmentApi.createDesignation(data);
        toast.success('Designation created successfully');
      }
      setShowModal(false);
      setEditingDesignation(null);
      reset();
      fetchDesignations();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to save designation');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this designation?')) return;
    try {
      await departmentApi.deleteDesignation(id);
      toast.success('Designation deleted');
      fetchDesignations();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to delete designation');
    }
  };

  const handleEdit = (designation: Designation) => {
    setEditingDesignation(designation);
    reset({
      name: designation.name,
      description: designation.description || '',
    });
    setShowModal(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Designations</h1>
            <p className="text-gray-500 mt-1">Manage designations</p>
          </div>
          {canManage && (
            <Button onClick={() => { setEditingDesignation(null); reset(); setShowModal(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Designation
            </Button>
          )}
        </div>

        <Card>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Employees</TableHead>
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
                ) : designations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-gray-500">
                      No designations found
                    </TableCell>
                  </TableRow>
                ) : (
                  designations.map((designation) => (
                    <TableRow key={designation.id}>
                      <TableCell className="font-medium">{designation.name}</TableCell>
                      <TableCell>{designation.description || 'N/A'}</TableCell>
                      <TableCell>
                        <Badge variant="default">{designation._count?.employees || 0} employees</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {canManage && (
                          <div className="flex items-center justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => handleEdit(designation)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(designation.id)} className="text-red-600 hover:text-red-700">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Add/Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b">
                <h2 className="text-xl font-semibold">{editingDesignation ? 'Edit Designation' : 'Add Designation'}</h2>
                <button onClick={() => { setShowModal(false); setEditingDesignation(null); }} className="text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-4">
                <Input label="Designation Name" {...register('name')} error={errors.name?.message} />
                <div>
                  <label className="form-label">Description</label>
                  <textarea
                    {...register('description')}
                    rows={3}
                    className="form-input"
                    placeholder="Enter description (optional)"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={() => { setShowModal(false); setEditingDesignation(null); }}>Cancel</Button>
                  <Button type="submit" isLoading={isLoading}>
                    {editingDesignation ? 'Update' : 'Create'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}