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
            backgroundColor: '#181818',
            border: '1px solid #2F2F2F',
            borderRadius: '4px'
          }
        }
      }}
    >
      <DialogTitle className="border-b border-[#2F2F2F]">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E50914]">
          INVENTORY TOP-UP
        </span>
        <p className="mt-1 text-lg font-bold text-white">{event.name}</p>
      </DialogTitle>

      <DialogContent className="flex flex-col gap-4 pt-4">
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}

        <p className="text-xs font-mono text-[#B3B3B3]">
          CURRENT SEATS AVAILABLE: <strong className="text-white">{event.seatsAvailable}</strong>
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
                borderColor: seatsInput === String(preset) ? '#E50914' : '#2F2F2F',
                color: '#FFFFFF'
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

      <DialogActions className="border-t border-[#2F2F2F] px-6 py-4">
        <Button
          variant="outlined"
          onClick={onClose}
          disabled={submitting}
          sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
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
