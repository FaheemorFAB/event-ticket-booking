'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Alert, Button, Skeleton } from '@mui/material';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cancelBooking, fetchMyBookings } from '../../lib/api/bookingsApi';
import { ApiClientError } from '../../lib/api/client';
import type { BookingWithEvent } from '../../types/api';
import { BookingLedgerRow } from './BookingLedgerRow';
import { CancelConfirmDialog } from './CancelConfirmDialog';

gsap.registerPlugin(useGSAP);

interface MyBookingsViewProps {
  nowMs?: number;
}

/**
 * Logged-in patron's reservation ledger supporting live cancellation with seat release.
 */
export function MyBookingsView({ nowMs }: MyBookingsViewProps) {
  const { token, logout } = useAuth();
  const listRef = useRef<HTMLDivElement | null>(null);
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingWithEvent | null>(null);

  useGSAP(
    () => {
      if (!listRef.current || loading || bookings.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.ledger-row-anim', {
          y: 14,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity'
        });
      });
      return () => mm.revert();
    },
    { scope: listRef, dependencies: [loading, bookings.length] }
  );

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
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {confirmedCount} active {confirmedCount === 1 ? 'reservation' : 'reservations'} ·{' '}
            {totalTickets} {totalTickets === 1 ? 'ticket' : 'tickets'}
          </p>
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
        <div className="loader-deferred flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton
              key={i}
              variant="rectangular"
              animation={false}
              className="skeleton-calm"
              height={120}
              sx={{ bgcolor: 'var(--bg-subtle)', borderRadius: '4px' }}
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center shadow-[var(--shadow-card)] rounded-[4px]">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[var(--text-primary)]">
            No reservations yet
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Explore upcoming concerts, summits, sports, and theatre events to reserve seats.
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
        <div ref={listRef} className="flex flex-col gap-4">
          {bookings.map((booking) => (
            <div key={booking.id} className="ledger-row-anim">
              <BookingLedgerRow
                booking={booking}
                onRequestCancel={setCancelTarget}
                nowMs={nowMs}
              />
            </div>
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
