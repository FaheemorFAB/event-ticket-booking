'use client';

import React from 'react';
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
  return (
    <TableContainer className="border border-[#2F2F2F] bg-[#181818] rounded-[4px]">
      <Table aria-label="Admin events inventory table">
        <TableHead>
          <TableRow sx={{ backgroundColor: '#141414' }}>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}>
              Code
            </TableCell>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}>
              Event &amp; venue
            </TableCell>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}>
              Category
            </TableCell>
            <TableCell sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}>
              Date
            </TableCell>
            <TableCell
              align="right"
              sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}
            >
              Price
            </TableCell>
            <TableCell
              align="right"
              sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}
            >
              Seats
            </TableCell>
            <TableCell
              align="right"
              sx={{ fontSize: '0.75rem', fontWeight: 600, color: '#9E9E9E' }}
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
              sx={{ '& td': { borderBottom: '1px solid rgba(255,255,255,0.06)' } }}
            >
              <TableCell>
                <span className="whitespace-nowrap font-mono text-xs text-[#9E9E9E]">
                  {event.eventCode}
                </span>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  <img
                    src={getEventArtwork(event.category).src}
                    alt=""
                    aria-hidden="true"
                    className="hidden h-9 w-16 shrink-0 border border-white/10 object-cover sm:block rounded-[2px]"
                  />
                  <div className="min-w-[180px]">
                    <p className="font-semibold text-white">{event.name}</p>
                    <p className="text-xs text-[#9E9E9E]">{event.venue}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="whitespace-nowrap text-xs capitalize text-[#D4D4D4]">
                  {event.category}
                </span>
              </TableCell>
              <TableCell>
                <span className="whitespace-nowrap text-xs tabular-nums text-[#B3B3B3]">
                  {formatEventDateTime(event.dateTime)}
                </span>
              </TableCell>
              <TableCell align="right">
                <span className="text-sm font-semibold tabular-nums text-white">
                  {formatCurrency(event.ticketPrice)}
                </span>
              </TableCell>
              <TableCell align="right">
                <span
                  className={`text-sm font-bold tabular-nums ${
                    event.seatsAvailable === 0 ? 'text-[#E50914]' : 'text-[#46D369]'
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
                    sx={{ borderColor: '#2F2F2F', color: '#46D369', whiteSpace: 'nowrap' }}
                  >
                    + Seats
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onEdit(event)}
                    aria-label={`Edit ${event.name}`}
                    startIcon={<Edit className="h-3.5 w-3.5" />}
                    sx={{ borderColor: '#2F2F2F', color: '#FFFFFF', whiteSpace: 'nowrap' }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onDelete(event)}
                    aria-label={`Delete ${event.name}`}
                    startIcon={<Trash2 className="h-3.5 w-3.5" />}
                    sx={{ borderColor: '#E50914', color: '#E50914', whiteSpace: 'nowrap' }}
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
