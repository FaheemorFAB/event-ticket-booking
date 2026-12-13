'use client';

import React, { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle
} from '@mui/material';
import { formatCurrency } from '../../lib/formatters';
import type { BookingWithEvent } from '../../types/api';

interface CancelConfirmDialogProps {
  booking: BookingWithEvent | null;
  open: boolean;
  onClose: () => void;
  onConfirmCancel: (bookingId: string) => Promise<void>;
}

/**
 * Confirmation modal preventing accidental ticket cancellations and displaying API feedback.
 */
export function CancelConfirmDialog({
  booking,
  open,
  onClose,
  onConfirmCancel
}: CancelConfirmDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onConfirmCancel(booking.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: {
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '4px'
          }
        }
      }}
    >
      <DialogTitle className="border-b border-[var(--border-subtle)]">
        <p className="text-lg font-bold text-[var(--text-primary)]">Cancel this reservation?</p>
      </DialogTitle>

      <DialogContent className="flex flex-col gap-3 pt-4">
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}
        <p className="text-sm text-[var(--text-secondary)]">
          You are cancelling <strong className="text-[var(--text-primary)]">{booking.tickets}</strong>{' '}
          ticket(s) for <strong className="text-[var(--text-primary)]">{booking.event.name}</strong> (
          <span className="font-mono">{formatCurrency(booking.totalPrice)}</span>). Seats will be
          returned immediately to public availability.
        </p>
      </DialogContent>

      <DialogActions className="border-t border-[var(--border-subtle)] px-6 py-4">
        <Button
          variant="outlined"
          onClick={onClose}
          disabled={submitting}
          sx={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
        >
          Keep Tickets
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={handleConfirm}
          disabled={submitting}
        >
          {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
