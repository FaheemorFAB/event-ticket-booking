'use client';

import React from 'react';
import Link from 'next/link';
import { Button, CircularProgress } from '@mui/material';
import { ArrowRight } from 'lucide-react';
import { EventDiscoveryDashboard } from '../components/events/EventDiscoveryDashboard';
import { ShaderSpotlightBackdrop } from '../components/visual/ShaderSpotlightBackdrop';
import { useOptionalAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user, isLoading } = useOptionalAuth();

  if (isLoading) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-[#141414]">
        <div className="loader-deferred flex flex-col items-center gap-4">
          <CircularProgress size={28} sx={{ color: '#E50914' }} />
          <p className="text-sm text-[#A3A3A3]">Loading StagePass...</p>
        </div>
      </main>
    );
  }

  if (user) {
    return <EventDiscoveryDashboard />;
  }

  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-[#141414] text-white">
      <ShaderSpotlightBackdrop intensity="medium" />

      <section className="relative z-10 mx-auto flex max-w-7xl flex-col gap-10 px-6 py-16 sm:py-24">
        <div className="max-w-3xl border border-white/10 bg-[#181818]/90 p-8 shadow-[0_28px_70px_rgba(0,0,0,0.65)] backdrop-blur-md rounded-[4px] sm:p-12">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
            <span className="inline-block h-4 w-1 bg-[#E50914]" aria-hidden="true" />
            <span>STAGEPASS</span>
          </div>

          <h1 className="mt-5 font-[family-name:var(--font-display)] text-4xl font-bold leading-[1.02] tracking-tight text-white sm:text-6xl">
            Front-row access to every live stage
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#B3B3B3]">
            Discover concerts, conferences, championship sports, and live theatre with instant seat
            locks and flexible pre-show cancellation.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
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
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 border-t border-white/10 pt-7 sm:grid-cols-3">
            <div>
              <p className="text-sm font-semibold text-white">Curated discovery</p>
              <p className="mt-1 text-sm text-[#9E9E9E]">
                Browse concerts, sports, conferences, and theatre in one place.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Locked availability</p>
              <p className="mt-1 text-sm text-[#9E9E9E]">
                Seats are held atomically at checkout with live inventory updates.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Flexible cancellation</p>
              <p className="mt-1 text-sm text-[#9E9E9E]">
                Cancel bookings directly from your account any time before curtain rise.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
