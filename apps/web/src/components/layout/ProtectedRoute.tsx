'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CircularProgress } from '@mui/material';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

/**
 * Guards authenticated and admin-only routes with explicit loading and 403 UI states.
 */
export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center bg-[#141414]">
        <div className="loader-deferred flex flex-col items-center gap-4">
          <CircularProgress size={28} sx={{ color: '#E50914' }} />
          <p className="text-sm text-[#B3B3B3]">Verifying StagePass session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (requireAdmin && user.role !== 'admin') {
    return (
      <div className="mx-auto my-20 max-w-lg border border-white/10 bg-[#181818] p-8 rounded-[4px]">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#E50914]">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <span>Access restricted</span>
        </div>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold text-white">
          Administrator Privileges Required
        </h1>
        <p className="mt-2 text-sm text-[#B3B3B3]">
          This studio console is reserved for StagePass event administrators.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
