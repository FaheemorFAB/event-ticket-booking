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
    <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[var(--bg-stage)] px-4 py-12">
      <ShaderSpotlightBackdrop intensity="high" className="opacity-35" />
      <img
        src={HERO_STAGE_ARTWORK}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[var(--bg-stage)]/90 via-[var(--bg-stage)]/82 to-[var(--bg-stage)]"
      />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        <AuthFormCard initialMode="register" onSuccess={() => router.push('/')} />
      </div>
    </main>
  );
}
