'use client';

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField
} from '@mui/material';
import type { EventRecord } from '../../types/api';

interface AddSeatsDialogProps {
  event: EventRecord | null;
  open: boolean;
  onClose: () => void;
  onConfirmSeats: (eventId: string, seats: number) => Promise<void>;
}

const PRESETS = [10, 25, 50, 100];

/**
 * Admin modal for topping up seat capacity on an event with whole integer presets or custom input.
 */
export function AddSeatsDialog({
  event,
  open,
  onClose,
  onConfirmSeats
}: AddSeatsDialogProps) {
  const [seatsInput, setSeatsInput] = useState('25');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSeatsInput('25');
    setError(null);
  }, [event?.id, open]);

  if (!event) return null;

  const handleConfirm = async () => {
    setError(null);
    const parsed = Number(seatsInput);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError('Seats to add must be a whole integer of at least 1.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirmSeats(event.id, parsed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add seats.');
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
        <p className="text-xs text-[var(--text-secondary)]">Add seats</p>
        <p className="mt-0.5 text-lg font-bold text-[var(--text-primary)]">{event.name}</p>
      </DialogTitle>

      <DialogContent className="flex flex-col gap-4 pt-4">
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}

        <p className="text-sm text-[var(--text-secondary)]">
          Current seats available:{' '}
          <strong className="text-[var(--text-primary)]">{event.seatsAvailable}</strong>
        </p>

        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset}
              type="button"
              variant="outlined"
              size="small"
              onClick={() => setSeatsInput(String(preset))}
              sx={{
                borderColor:
                  seatsInput === String(preset) ? 'var(--brand-crimson)' : 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              +{preset} Seats
            </Button>
          ))}
        </div>

        <TextField
          id="admin-add-seats-input"
          label="Seats to Add"
          type="number"
          value={seatsInput}
          onChange={(e) => setSeatsInput(e.target.value)}
          fullWidth
          slotProps={{ htmlInput: { min: 1, step: 1 } }}
        />
      </DialogContent>

      <DialogActions className="border-t border-[var(--border-subtle)] px-6 py-4">
        <Button
          variant="outlined"
          onClick={onClose}
          disabled={submitting}
          sx={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={handleConfirm}
          disabled={submitting}
        >
          {submitting ? 'Updating...' : 'Confirm Seats'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
