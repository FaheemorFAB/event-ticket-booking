'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Button, CircularProgress } from '@mui/material';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { EventDiscoveryDashboard } from '../components/events/EventDiscoveryDashboard';
import { HERO_STAGE_ARTWORK, getEventArtwork } from '../lib/artwork';
import { useOptionalAuth } from '../context/AuthContext';
import type { EventCategory } from '../types/api';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const NIGHTS: {
  category: EventCategory;
  title: string;
  line: string;
  span: string;
}[] = [
  {
    category: 'concert',
    title: 'Gigs and tours',
    line: 'Orchestras, bands and big light shows.',
    span: 'md:col-span-7'
  },
  {
    category: 'conference',
    title: 'Talks and summits',
    line: 'Keynotes, workshops and long coffee queues.',
    span: 'md:col-span-5'
  },
  {
    category: 'sports',
    title: 'Match nights',
    line: 'Floodlights, flags and a stadium on its feet.',
    span: 'md:col-span-5'
  },
  {
    category: 'theatre',
    title: 'Theatre',
    line: 'Velvet seats, dimming lights, curtain up.',
    span: 'md:col-span-7'
  }
];

const PROMISES = [
  {
    title: 'Seats are yours while you book',
    text: 'The moment you pick your seats they are held for you, so nobody can grab them during checkout.'
  },
  {
    title: 'Cancel if plans change',
    text: 'Cancel any time before the show starts and the seats go straight back on sale.'
  },
  {
    title: 'Tickets live in your account',
    text: 'Every booking gets its own ticket, ready to pull up at the door.'
  }
];

function Landing() {
  const rootRef = useRef<HTMLElement | null>(null);

  useGSAP(
    () => {
      if (!rootRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.land-hero-bg', {
          scale: 1.07,
          duration: 1.4,
          ease: 'power2.out',
          clearProps: 'transform'
        });
        gsap.from('.land-in', {
          y: 26,
          opacity: 0,
          duration: 0.75,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform,opacity'
        });
        gsap.from('.mood-card', {
          y: 26,
          scale: 0.985,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '.mood-grid',
            start: 'top 90%',
            once: true
          }
        });
        gsap.from('.promise-row', {
          y: 18,
          duration: 0.55,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '.promises-list',
            start: 'top 90%',
            once: true
          }
        });
        gsap.from('.closing-band-in', {
          y: 22,
          duration: 0.6,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '.closing-band',
            start: 'top 92%',
            once: true
          }
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <main ref={rootRef} className="bg-[var(--bg-stage)] text-[var(--text-primary)]">
      {/* Hero */}
      <section className="relative flex min-h-[calc(100svh-4rem)] items-end overflow-hidden bg-[#0F0F0F] text-white">
        <img
          src={HERO_STAGE_ARTWORK}
          alt=""
          aria-hidden="true"
          className="land-hero-bg absolute inset-0 h-full w-full object-cover object-[70%_50%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D]/92 via-[#0D0D0D]/40 to-black/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/30 to-transparent"
        />

        <div className="relative mx-auto w-full max-w-7xl px-6 pb-14 pt-32 sm:pb-20">
          <h1 className="land-in max-w-[11ch] font-[family-name:var(--font-display)] text-[clamp(3.4rem,11vw,9rem)] font-extrabold leading-[0.88] tracking-[-0.045em]">
            Go see something <span className="text-[var(--brand-crimson)]">live.</span>
          </h1>

          <div className="mt-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <p className="land-in max-w-md text-lg leading-relaxed text-white/85">
              Gigs, talks, matches and plays. Pick a night, pick your seats, and your tickets are
              ready in about a minute.
            </p>
            <div className="land-in flex flex-wrap gap-3">
              <Button
                component={Link}
                href="/register"
                variant="contained"
                color="primary"
                size="large"
                endIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                sx={{ minHeight: 52, px: 3.5, fontSize: '1rem' }}
              >
                Create an account
              </Button>
              <Button
                component={Link}
                href="/login"
                variant="outlined"
                size="large"
                sx={{
                  minHeight: 52,
                  px: 3.5,
                  fontSize: '1rem',
                  borderColor: 'rgba(255,255,255,0.45)',
                  color: '#fff'
                }}
              >
                Sign in
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* What's on */}
      <section className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
        <div className="mb-12 flex flex-col gap-3 sm:mb-16">
          <h2 className="max-w-[16ch] font-[family-name:var(--font-display)] text-4xl font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-6xl">
            Whatever you’re in the mood for
          </h2>
          <p className="max-w-lg text-[var(--text-secondary)]">
            Sign in to see what’s on this season and book in a couple of taps.
          </p>
        </div>

        <div className="mood-grid grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
          {NIGHTS.map(({ category, title, line, span }) => (
            <Link
              key={category}
              href="/login"
              className={`mood-card group relative block min-h-[300px] overflow-hidden rounded-[4px] bg-[#141414] text-white shadow-[var(--shadow-card)] md:min-h-[440px] ${span}`}
            >
              <img
                src={getEventArtwork(category).src}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
              />
              <ArrowUpRight
                className="absolute right-5 top-5 h-6 w-6 text-white/70 transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-white"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <h3 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight sm:text-4xl">
                  {title}
                </h3>
                <p className="mt-2 max-w-xs text-white/80">{line}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Promises */}
      <section className="mx-auto max-w-7xl px-6 pb-24 sm:pb-32">
        <div className="grid gap-12 lg:grid-cols-12">
          <h2 className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-[0.98] tracking-[-0.03em] sm:text-5xl lg:col-span-5">
            No queues, no fuss.
          </h2>
          <div className="promises-list lg:col-span-7">
            {PROMISES.map((p) => (
              <div
                key={p.title}
                className="promise-row grid gap-2 border-t-2 border-[var(--border-strong)] py-7 sm:grid-cols-[0.9fr_1.1fr] sm:gap-8"
              >
                <h3 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight sm:text-2xl">
                  {p.title}
                </h3>
                <p className="text-[var(--text-secondary)]">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing */}
      <section className="closing-band bg-[var(--brand-crimson)] text-white">
        <div className="closing-band-in mx-auto flex max-w-7xl flex-col gap-10 px-6 py-20 sm:py-28 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[14ch] font-[family-name:var(--font-display)] text-5xl font-extrabold leading-[0.92] tracking-[-0.04em] sm:text-7xl">
            Your next night out starts here.
          </h2>
          <div className="flex flex-col items-start gap-4">
            <Button
              component={Link}
              href="/register"
              variant="contained"
              size="large"
              sx={{
                minHeight: 54,
                px: 4,
                bgcolor: '#fff',
                color: '#141414',
                '&:hover': { bgcolor: '#f0f0f0' }
              }}
            >
              Create an account
            </Button>
            <Link href="/login" className="text-white underline underline-offset-4">
              Already have one? Sign in
            </Link>
          </div>
        </div>
        <div className="border-t border-white/25">
          <p className="mx-auto max-w-7xl px-6 py-5 text-sm text-white/85">
            <span className="font-[family-name:var(--font-display)] font-bold">StagePass</span>
            {'  '}Live events, simply booked.
          </p>
        </div>
      </section>
    </main>
  );
}

export default function HomePage() {
  const { user, isLoading } = useOptionalAuth();

  if (isLoading) {
    return (
      <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-[var(--bg-stage)]">
        <div className="loader-deferred flex flex-col items-center gap-4">
          <CircularProgress size={28} sx={{ color: 'var(--brand-crimson)' }} />
          <p className="text-sm text-[var(--text-secondary)]">Getting things ready…</p>
        </div>
      </main>
    );
  }

  if (user) {
    return <EventDiscoveryDashboard />;
  }

  return <Landing />;
}