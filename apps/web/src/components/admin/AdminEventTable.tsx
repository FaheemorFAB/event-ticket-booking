'use client';

import React, { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from '@mui/material';
import { Edit, PlusSquare, Trash2 } from 'lucide-react';
import { getEventArtwork } from '../../lib/artwork';
import { formatCurrency, formatEventDateTime } from '../../lib/formatters';
import type { EventRecord } from '../../types/api';

gsap.registerPlugin(useGSAP);

interface AdminEventTableProps {
  events: EventRecord[];
  onEdit: (event: EventRecord) => void;
  onAddSeats: (event: EventRecord) => void;
  onDelete: (event: EventRecord) => void;
}

/**
 * Structured rectangular inventory table for Admin event CRUD and seat top-ups.
 */
export function AdminEventTable({
  events,
  onEdit,
  onAddSeats,
  onDelete
}: AdminEventTableProps) {
  const tableRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      if (!tableRef.current || events.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.admin-row-anim', {
          y: 10,
          opacity: 0,
          duration: 0.38,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform,opacity'
        });
      });
      return () => mm.revert();
    },
    { scope: tableRef, dependencies: [events.length] }
  );

  return (
    <TableContainer
      ref={tableRef}
      className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[4px]"
    >
      <Table aria-label="Admin events inventory table">
        <TableHead>
          <TableRow sx={{ backgroundColor: 'var(--bg-subtle)' }}>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Code
            </TableCell>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Event &amp; venue
            </TableCell>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Category
            </TableCell>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Date
            </TableCell>
            <TableCell
              align="right"
              sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Price
            </TableCell>
            <TableCell
              align="right"
              sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Seats
            </TableCell>
            <TableCell
              align="right"
              sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Actions
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {events.map((event) => (
            <TableRow
              key={event.id}
              hover
              className="admin-row-anim"
              sx={{ '& td': { borderBottom: '1px solid var(--border-hairline)' } }}
            >
              <TableCell>
                <span className="whitespace-nowrap font-mono text-xs text-[var(--text-secondary)]">
                  {event.eventCode}
                </span>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  <img
                    src={getEventArtwork(event.category).src}
                    alt=""
                    aria-hidden="true"
                    className="hidden h-9 w-16 shrink-0 border border-[var(--border-hairline)] object-cover sm:block rounded-[2px]"
                  />
                  <div className="min-w-[180px]">
                    <p className="font-semibold text-[var(--text-primary)]">{event.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{event.venue}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="whitespace-nowrap text-xs capitalize text-[var(--text-primary)]">
                  {event.category}
                </span>
              </TableCell>
              <TableCell>
                <span className="whitespace-nowrap text-xs tabular-nums text-[var(--text-secondary)]">
                  {formatEventDateTime(event.dateTime)}
                </span>
              </TableCell>
              <TableCell align="right">
                <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(event.ticketPrice)}
                </span>
              </TableCell>
              <TableCell align="right">
                <span
                  className={`text-sm font-bold tabular-nums ${
                    event.seatsAvailable === 0
                      ? 'text-[var(--status-critical)]'
                      : 'text-[var(--status-available)]'
                  }`}
                >
                  {event.seatsAvailable}
                </span>
              </TableCell>
              <TableCell align="right">
                <div className="flex flex-wrap justify-end gap-2 lg:flex-nowrap">
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onAddSeats(event)}
                    aria-label={`Add seats to ${event.name}`}
                    startIcon={<PlusSquare className="h-3.5 w-3.5" />}
                    sx={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--status-available)',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    + Seats
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onEdit(event)}
                    aria-label={`Edit ${event.name}`}
                    startIcon={<Edit className="h-3.5 w-3.5" />}
                    sx={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onDelete(event)}
                    aria-label={`Delete ${event.name}`}
                    startIcon={<Trash2 className="h-3.5 w-3.5" />}
                    sx={{
                      borderColor: 'var(--brand-crimson)',
                      color: 'var(--brand-crimson)',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
