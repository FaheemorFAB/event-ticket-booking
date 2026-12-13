'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Alert, Button, Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import { Minus, Plus, Ticket, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getEventArtwork } from '../../lib/artwork';
import { bookEventTickets, type BookingActionResponse } from '../../lib/api/bookingsApi';
import { ApiClientError } from '../../lib/api/client';
import { formatCurrency, formatEventDateTime } from '../../lib/formatters';
import type { BookingWithEvent, EventRecord } from '../../types/api';
import { TicketStubReceipt } from '../visual/TicketStubReceipt';

gsap.registerPlugin(useGSAP);

interface BookingModalProps {
  event: EventRecord | null;
  open: boolean;
  onClose: () => void;
  onBookingConfirmed: (result: BookingActionResponse) => void;
}

/**
 * Cinema-styled ticket selection dialog displaying event key-art, bounded quantity stepper,
 * transparent itemized subtotal, and real-time total pricing with tactile GSAP feedback.
 */
export function BookingModal({
  event,
  open,
  onClose,
  onBookingConfirmed
}: BookingModalProps) {
  const { token, logout } = useAuth();
  const countRef = useRef<HTMLSpanElement | null>(null);
  const totalRef = useRef<HTMLParagraphElement | null>(null);
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingWithEvent | null>(null);

  useEffect(() => {
    setTickets(1);
    setErrorMessage(null);
    setConfirmedBooking(null);
  }, [event?.id, open]);

  useGSAP(
    () => {
      if (!open || confirmedBooking) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (countRef.current) {
          gsap.fromTo(
            countRef.current,
            { scale: 1.35, y: -4 },
            { scale: 1, y: 0, duration: 0.28, ease: 'back.out(2.2)', clearProps: 'transform' }
          );
        }
        if (totalRef.current) {
          gsap.fromTo(
            totalRef.current,
            { scale: 0.92, y: 4, opacity: 0.7 },
            {
              scale: 1,
              y: 0,
              opacity: 1,
              duration: 0.28,
              ease: 'back.out(2)',
              clearProps: 'transform,opacity'
            }
          );
        }
      });
      return () => mm.revert();
    },
    { dependencies: [tickets, open, confirmedBooking] }
  );

  if (!event) return null;

  const maxSeats = Math.max(1, event.seatsAvailable);
  const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
  const artwork = getEventArtwork(event.category);

  const handleConfirm = async () => {
    if (!token) {
      setErrorMessage('Please sign in to complete your booking.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await bookEventTickets(token, event.id, tickets, logout);
      setConfirmedBooking(result.booking);
      onBookingConfirmed(result);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to complete booking.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{
        paper: {
          sx: {
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '4px',
            overflow: 'hidden'
          }
        }
      }}
    >
      <DialogTitle className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {confirmedBooking ? 'Booking confirmation' : 'Select tickets'}
          </p>
          <p className="mt-0.5 font-[family-name:var(--font-display)] text-xl font-bold text-[var(--text-primary)]">
            {event.name}
          </p>
        </div>
        <IconButton
          aria-label="Close booking dialog"
          onClick={onClose}
          sx={{ color: 'var(--text-secondary)', borderRadius: '2px' }}
        >
          <X className="h-5 w-5" />
        </IconButton>
      </DialogTitle>

      <DialogContent className="p-6">
        {confirmedBooking ? (
          <TicketStubReceipt booking={confirmedBooking} onDone={onClose} />
        ) : (
          <div className="flex flex-col gap-5 pt-2">
            <div className="relative overflow-hidden border border-white/10 bg-[#101010] text-white rounded-[4px]">
              <img
                src={artwork.src}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101010] via-[#101010]/85 to-[#101010]/70"
              />
              <div className="relative z-10 grid grid-cols-2 gap-3 p-4">
                <div>
                  <p className="text-xs text-white/60">Venue &amp; date</p>
                  <p className="mt-1 text-sm font-medium text-white">{event.venue}</p>
                  <p className="mt-0.5 text-xs text-white/80">
                    {formatEventDateTime(event.dateTime)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-white/60">Per ticket</p>
                  <p className="mt-1 text-base font-bold tabular-nums text-white">
                    {formatCurrency(event.ticketPrice)}
                  </p>
                  <p className="mt-0.5 text-xs text-[#46D369]">
                    {event.seatsAvailable} seats left
                  </p>
                </div>
              </div>
            </div>

            {errorMessage && (
              <Alert
                severity="error"
                role="alert"
                className="border border-[var(--brand-crimson)]/40 bg-[var(--brand-crimson)]/10 text-[var(--text-primary)]"
              >
                {errorMessage}
              </Alert>
            )}

            <div className="flex flex-col gap-3 border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 rounded-[4px]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Ticket quantity
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Up to {maxSeats} seats remaining
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <IconButton
                    aria-label="Decrease tickets"
                    disabled={tickets <= 1 || submitting}
                    onClick={() => setTickets((prev) => Math.max(1, prev - 1))}
                    sx={{
                      border: '1px solid var(--border-strong)',
                      borderRadius: '2px',
                      color: 'var(--text-primary)',
                      backgroundColor: 'var(--bg-surface)'
                    }}
                  >
                    <Minus className="h-4 w-4" />
                  </IconButton>

                  <span
                    ref={countRef}
                    data-testid="ticket-count"
                    className="inline-block w-8 text-center text-lg font-bold tabular-nums text-[var(--text-primary)]"
                  >
                    {tickets}
                  </span>

                  <IconButton
                    aria-label="Increase tickets"
                    disabled={tickets >= maxSeats || submitting}
                    onClick={() => setTickets((prev) => Math.min(maxSeats, prev + 1))}
                    sx={{
                      border: '1px solid var(--border-strong)',
                      borderRadius: '2px',
                      color: 'var(--text-primary)',
                      backgroundColor: 'var(--bg-surface)'
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>

              <div
                data-testid="pass-strip"
                className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]"
              >
                <span>
                  {tickets} × {formatCurrency(event.ticketPrice)}
                </span>
                <span className="tabular-nums font-medium text-[var(--text-primary)]">
                  {tickets === 1 ? '1 guest' : `${tickets} guests`}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Total</p>
                <p
                  ref={totalRef}
                  data-testid="booking-total-due"
                  className="text-2xl font-bold tabular-nums text-[var(--text-primary)]"
                >
                  {formatCurrency(totalPrice)}
                </p>
              </div>

              <Button
                variant="contained"
                color="primary"
                size="large"
                disabled={submitting || event.seatsAvailable <= 0}
                onClick={handleConfirm}
                startIcon={<Ticket className="h-4 w-4" />}
              >
                {submitting ? 'Confirming...' : 'Confirm Booking'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
