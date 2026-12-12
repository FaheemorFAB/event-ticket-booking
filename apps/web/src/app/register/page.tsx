'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthFormCard } from '../../components/auth/AuthFormCard';
import { ShaderSpotlightBackdrop } from '../../components/visual/ShaderSpotlightBackdrop';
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
    <main className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <ShaderSpotlightBackdrop intensity="high" />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-6">
        <div className="text-center">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#B3B3B3]">
            STAGEPASS MEMBERSHIP
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl tracking-wider text-white sm:text-5xl">
            CLAIM YOUR PASS
          </h1>
        </div>
        <AuthFormCard initialMode="register" onSuccess={() => router.push('/')} />
      </div>
    </main>
  );
}
