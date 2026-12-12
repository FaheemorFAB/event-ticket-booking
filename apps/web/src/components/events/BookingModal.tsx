'use client';

import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import { Minus, Plus, Ticket, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getEventArtwork } from '../../lib/artwork';
import { bookEventTickets, type BookingActionResponse } from '../../lib/api/bookingsApi';
import { ApiClientError } from '../../lib/api/client';
import { formatCurrency, formatEventDateTime } from '../../lib/formatters';
import type { BookingWithEvent, EventRecord } from '../../types/api';
import { TicketStubReceipt } from '../visual/TicketStubReceipt';

interface BookingModalProps {
  event: EventRecord | null;
  open: boolean;
  onClose: () => void;
  onBookingConfirmed: (result: BookingActionResponse) => void;
}

const MAX_RENDERED_PASS_TOKENS = 6;

/**
 * Cinema-styled ticket selection dialog displaying event key-art, live rectangular
 * admission pass tokens, bounded quantity stepper, and real-time total pricing.
 */
export function BookingModal({
  event,
  open,
  onClose,
  onBookingConfirmed
}: BookingModalProps) {
  const { token, logout } = useAuth();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingWithEvent | null>(null);

  useEffect(() => {
    setTickets(1);
    setErrorMessage(null);
    setConfirmedBooking(null);
  }, [event?.id, open]);

  if (!event) return null;

  const maxSeats = Math.max(1, event.seatsAvailable);
  const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
  const artwork = getEventArtwork(event.category);
  const visibleTokens = Math.min(tickets, MAX_RENDERED_PASS_TOKENS);
  const overflowCount = Math.max(0, tickets - MAX_RENDERED_PASS_TOKENS);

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
            backgroundColor: '#161616',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '4px',
            overflow: 'hidden'
          }
        }
      }}
    >
      <DialogTitle className="flex items-center justify-between border-b border-white/[0.08] bg-[#121212] px-6 py-4">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E50914]">
            {confirmedBooking ? 'RESERVATION CONFIRMED' : 'STAGEPASS BOX OFFICE // SELECT TICKETS'}
          </span>
          <p className="mt-0.5 text-lg font-bold text-white">{event.name}</p>
        </div>
        <IconButton
          aria-label="Close booking dialog"
          onClick={onClose}
          sx={{ color: '#B3B3B3', borderRadius: '2px' }}
        >
          <X className="h-5 w-5" />
        </IconButton>
      </DialogTitle>

      <DialogContent className="p-6">
        {confirmedBooking ? (
          <TicketStubReceipt booking={confirmedBooking} onDone={onClose} />
        ) : (
          <div className="flex flex-col gap-5 pt-2">
            <div className="relative overflow-hidden border border-white/[0.08] bg-[#101010] rounded-[2px]">
              <img
                src={artwork.src}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101010] via-[#101010]/85 to-[#101010]/70"
              />
              <div className="relative z-10 grid grid-cols-2 gap-3 p-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#9E9E9E]">
                    VENUE &amp; SCHEDULE
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">{event.venue}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#D4D4D4]">
                    {formatEventDateTime(event.dateTime)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#9E9E9E]">
                    UNIT PRICE // AVAILABLE
                  </p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-white">
                    {formatCurrency(event.ticketPrice)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#46D369]">
                    {event.seatsAvailable} seats left
                  </p>
                </div>
              </div>
            </div>

            {errorMessage && (
              <Alert
                severity="error"
                role="alert"
                className="border border-[#E50914]/50 bg-[#E50914]/10 text-white"
              >
                {errorMessage}
              </Alert>
            )}

            <div className="flex flex-col gap-3 border border-white/[0.08] bg-[#1B1B1B] p-4 rounded-[2px]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">Ticket Quantity</p>
                  <p className="text-xs text-[#9E9E9E]">Whole passes (max {maxSeats})</p>
                </div>

                <div className="flex items-center gap-3">
                  <IconButton
                    aria-label="Decrease tickets"
                    disabled={tickets <= 1 || submitting}
                    onClick={() => setTickets((prev) => Math.max(1, prev - 1))}
                    sx={{ border: '1px solid #3A3A3A', borderRadius: '2px', color: '#FFFFFF' }}
                  >
                    <Minus className="h-4 w-4" />
                  </IconButton>

                  <span
                    data-testid="ticket-count"
                    className="w-8 text-center font-mono text-lg font-bold tabular-nums text-white"
                  >
                    {tickets}
                  </span>

                  <IconButton
                    aria-label="Increase tickets"
                    disabled={tickets >= maxSeats || submitting}
                    onClick={() => setTickets((prev) => Math.min(maxSeats, prev + 1))}
                    sx={{ border: '1px solid #3A3A3A', borderRadius: '2px', color: '#FFFFFF' }}
                  >
                    <Plus className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>

              <div
                data-testid="pass-strip"
                className="flex flex-wrap items-center gap-1.5 border-t border-dashed border-white/10 pt-3"
              >
                {Array.from({ length: visibleTokens }, (_, idx) => (
                  <span
                    key={idx}
                    className="border border-[#E50914]/60 bg-[#E50914]/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest text-white rounded-[2px]"
                  >
                    PASS {String(idx + 1).padStart(2, '0')}
                  </span>
                ))}
                {overflowCount > 0 && (
                  <span className="border border-white/15 bg-[#121212] px-2 py-0.5 font-mono text-[10px] text-[#B3B3B3] rounded-[2px]">
                    +{overflowCount} MORE
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9E9E9E]">
                  TOTAL DUE
                </p>
                <p
                  data-testid="booking-total-due"
                  className="font-mono text-2xl font-bold tabular-nums text-white"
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
