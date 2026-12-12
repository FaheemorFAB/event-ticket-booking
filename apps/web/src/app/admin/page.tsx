'use client';

import React from 'react';
import { AdminStudioView } from '../../components/admin/AdminStudioView';
import { ProtectedRoute } from '../../components/layout/ProtectedRoute';

export default function AdminPage() {
  return (
    <ProtectedRoute requireAdmin>
      <AdminStudioView />
    </ProtectedRoute>
  );
}
