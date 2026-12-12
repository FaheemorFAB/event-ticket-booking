import React from 'react';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#141414] text-white">
      <header className="border-b border-[#2F2F2F] bg-[#141414]/95 px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="border-l-4 border-[#E50914] pl-3 text-2xl font-bold tracking-[0.14em] text-white">
              STAGEPASS
            </span>
            <span className="hidden border border-[#2F2F2F] bg-[#181818] px-2.5 py-1 font-mono text-xs uppercase tracking-widest text-[#B3B3B3] sm:inline-block rounded-[2px]">
              BOX OFFICE PLATFORM
            </span>
          </div>
          <span className="border-l-2 border-[#46D369] pl-3 font-mono text-xs uppercase tracking-wider text-[#B3B3B3]">
            SPRINT 0 FOUNDATION
          </span>
        </div>
      </header>

      <section className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-20">
        <div className="max-w-3xl border border-[#2F2F2F] bg-[#181818] p-8 rounded-[4px]">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[#E50914]">
            NEXT.JS APP ROUTER // SUPABASE POSTGRESQL + JWT
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Cinematic Event Booking Architecture Ready
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#B3B3B3]">
            Core workspace, database migrations, Row Level Security hardening, and automated CI
            verification are active. Authentication, event discovery rails, and atomic seat
            reservations roll out in subsequent sprint PRs.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#2F2F2F] pt-6 sm:grid-cols-3">
            <div className="border border-[#2F2F2F] bg-[#1F1F1F] p-4 rounded-[2px]">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#B3B3B3]">
                API LAYER
              </p>
              <p className="mt-1 text-sm font-semibold text-white">Express + TypeScript</p>
            </div>
            <div className="border border-[#2F2F2F] bg-[#1F1F1F] p-4 rounded-[2px]">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#B3B3B3]">
                DATA &amp; AUTH
              </p>
              <p className="mt-1 text-sm font-semibold text-white">Supabase PG + JWT</p>
            </div>
            <div className="border border-[#2F2F2F] bg-[#1F1F1F] p-4 rounded-[2px]">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#B3B3B3]">
                UI SYSTEM
              </p>
              <p className="mt-1 text-sm font-semibold text-white">Zero-Pill Cinema Grid</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
