'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Skeleton } from '@mui/material';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cancelBooking, fetchMyBookings } from '../../lib/api/bookingsApi';
import { ApiClientError } from '../../lib/api/client';
import type { BookingWithEvent } from '../../types/api';
import { BookingLedgerRow } from './BookingLedgerRow';
import { CancelConfirmDialog } from './CancelConfirmDialog';

interface MyBookingsViewProps {
  nowMs?: number;
}

/**
 * Logged-in patron's reservation ledger supporting live cancellation with seat release.
 */
export function MyBookingsView({ nowMs }: MyBookingsViewProps) {
  const { token, logout } = useAuth();
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingWithEvent | null>(null);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyBookings(token, logout);
      setBookings(res.bookings);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async (bookingId: string) => {
    if (!token) return;
    const res = await cancelBooking(token, bookingId, logout);
    setBookings((prev) => prev.map((b) => (b.id === res.booking.id ? res.booking : b)));
  };

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const totalTickets = bookings
    .filter((b) => b.status === 'confirmed')
    .reduce((sum, b) => sum + b.tickets, 0);

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#2F2F2F] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E50914]">
            STAGEPASS LEDGER
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl tracking-wider text-white">
            MY BOOKINGS
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="border border-[#2F2F2F] bg-[#181818] px-4 py-2.5 rounded-[2px]">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
              ACTIVE BOOKINGS
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#46D369]">
              {confirmedCount}
            </p>
          </div>
          <div className="border border-[#2F2F2F] bg-[#181818] px-4 py-2.5 rounded-[2px]">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#B3B3B3]">
              ACTIVE PASSES
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
              {totalTickets}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button color="inherit" size="small" onClick={loadBookings}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton
              key={i}
              variant="rectangular"
              height={120}
              sx={{ bgcolor: '#1F1F1F', borderRadius: '4px' }}
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="border border-[#2F2F2F] bg-[#181818] p-10 text-center rounded-[4px]">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E50914]">
            NO RESERVATIONS YET
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white">Your pass wallet is empty</h2>
          <p className="mt-2 text-sm text-[#B3B3B3]">
            Explore upcoming concerts, summits, sports, and theatre events to claim seats.
          </p>
          <Button
            component={Link}
            href="/"
            variant="contained"
            color="primary"
            className="mt-5"
            endIcon={<ArrowRight className="h-4 w-4" />}
          >
            Browse Upcoming Events
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {bookings.map((booking) => (
            <BookingLedgerRow
              key={booking.id}
              booking={booking}
              onRequestCancel={setCancelTarget}
              nowMs={nowMs}
            />
          ))}
        </div>
      )}

      <CancelConfirmDialog
        booking={cancelTarget}
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirmCancel={handleConfirmCancel}
      />
    </main>
  );
}
