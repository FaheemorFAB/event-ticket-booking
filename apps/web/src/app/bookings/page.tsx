'use client';

import React from 'react';
import { MyBookingsView } from '../../components/bookings/MyBookingsView';
import { ProtectedRoute } from '../../components/layout/ProtectedRoute';

export default function BookingsPage() {
  return (
    <ProtectedRoute>
      <MyBookingsView />
    </ProtectedRoute>
  );
}
