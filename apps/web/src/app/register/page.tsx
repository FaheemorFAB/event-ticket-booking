'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthFormCard } from '../../components/auth/AuthFormCard';
import { ShaderSpotlightBackdrop } from '../../components/visual/ShaderSpotlightBackdrop';
import { HERO_STAGE_ARTWORK } from '../../lib/artwork';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/');
    }
  }, [isLoading, user, router]);

  return (
    <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-12">
      <img
        src={HERO_STAGE_ARTWORK}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141414]/80 via-[#141414]/70 to-[#141414]"
      />
      <ShaderSpotlightBackdrop intensity="high" className="opacity-70 mix-blend-screen" />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-6">
        <div className="text-center">
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Create an account
          </h1>
          <p className="mt-2 text-sm text-[#B3B3B3]">
            Book concerts, sports, conferences, and live theatre on StagePass.
          </p>
        </div>
        <AuthFormCard initialMode="register" onSuccess={() => router.push('/')} />
      </div>
    </main>
  );
}
