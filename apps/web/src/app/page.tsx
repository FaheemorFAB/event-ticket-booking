'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@mui/material';
import { ArrowRight, ShieldCheck, Ticket } from 'lucide-react';
import { ShaderSpotlightBackdrop } from '../components/visual/ShaderSpotlightBackdrop';
import { useOptionalAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user, isLoading } = useOptionalAuth();

  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-[#141414] text-white">
      <ShaderSpotlightBackdrop intensity="medium" />

      <section className="relative z-10 mx-auto flex max-w-7xl flex-col gap-10 px-6 py-16 sm:py-24">
        <div className="max-w-3xl border border-[#2F2F2F] bg-[#181818]/90 p-8 backdrop-blur-md rounded-[4px] sm:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="border-l-4 border-[#E50914] pl-3 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white">
              STAGEPASS
            </span>
            <span className="border border-[#2F2F2F] bg-[#1F1F1F] px-2.5 py-1 font-mono text-[11px] uppercase tracking-widest text-[#B3B3B3] rounded-[2px]">
              LIVE BOX OFFICE
            </span>
          </div>

          <h1 className="mt-5 font-[family-name:var(--font-display)] text-5xl tracking-wide text-white sm:text-6xl">
            FRONT-ROW ACCESS TO EVERY LIVE STAGE
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#B3B3B3]">
            Discover upcoming concerts, technical summits, championship sports, and live theatre
            productions with instant seat-locked reservations and verified ticket stubs.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            {!isLoading && user ? (
              <>
                <Button
                  component={Link}
                  href="/bookings"
                  variant="contained"
                  color="primary"
                  size="large"
                  startIcon={<Ticket className="h-4 w-4" />}
                >
                  My Bookings
                </Button>
                {user.role === 'admin' && (
                  <Button
                    component={Link}
                    href="/admin"
                    variant="outlined"
                    size="large"
                    startIcon={<ShieldCheck className="h-4 w-4" />}
                    sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
                  >
                    Open Admin Studio
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  component={Link}
                  href="/login"
                  variant="contained"
                  color="primary"
                  size="large"
                  endIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Sign In to Browse Events
                </Button>
                <Button
                  component={Link}
                  href="/register"
                  variant="outlined"
                  size="large"
                  sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
                >
                  Create Account
                </Button>
              </>
            )}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 border-t border-[#2F2F2F] pt-6 sm:grid-cols-3">
            <div className="border border-[#2F2F2F] bg-[#1F1F1F] p-4 rounded-[2px]">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#E50914]">
                01 // DISCOVERY
              </p>
              <p className="mt-1 text-sm font-semibold text-white">Curated Category Rails</p>
            </div>
            <div className="border border-[#2F2F2F] bg-[#1F1F1F] p-4 rounded-[2px]">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#46D369]">
                02 // ATOMIC LOCKS
              </p>
              <p className="mt-1 text-sm font-semibold text-white">Zero-Oversell Seat Engine</p>
            </div>
            <div className="border border-[#2F2F2F] bg-[#1F1F1F] p-4 rounded-[2px]">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#F5C518]">
                03 // INSTANT STUBS
              </p>
              <p className="mt-1 text-sm font-semibold text-white">Pre-Start Flexible Cancel</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
