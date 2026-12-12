'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button, Drawer, IconButton } from '@mui/material';
import { LogOut, Menu, ShieldCheck, Ticket, X } from 'lucide-react';
import { useOptionalAuth } from '../../context/AuthContext';

/**
 * Sticky Netflix-inspired navigation header with role-aware links, sharp rectangular
 * identity stamps (zero pills), and mobile slide-over navigation drawer.
 */
export function CinemaNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useOptionalAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = user
    ? [
        { href: '/', label: 'Browse Events' },
        { href: '/bookings', label: 'My Bookings' },
        ...(user.role === 'admin' ? [{ href: '/admin', label: 'Admin Studio' }] : [])
      ]
    : [];

  const handleSignOut = () => {
    logout();
    setMobileOpen(false);
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#2F2F2F] bg-[#141414]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-3 border-l-4 border-[#E50914] pl-3 text-2xl font-bold tracking-[0.14em] text-white transition-opacity hover:opacity-90"
          >
            STAGEPASS
          </Link>

          {navItems.length > 0 && (
            <nav aria-label="Main navigation" className="hidden items-center gap-6 md:flex">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`border-b-2 py-5 text-sm font-medium tracking-wide transition-colors ${
                      active
                        ? 'border-[#E50914] text-white'
                        : 'border-transparent text-[#B3B3B3] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="flex items-center gap-2.5 border border-[#2F2F2F] bg-[#181818] px-3 py-1.5 rounded-[2px]">
                {user.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4 text-[#E50914]" aria-hidden="true" />
                ) : (
                  <Ticket className="h-4 w-4 text-[#46D369]" aria-hidden="true" />
                )}
                <span className="text-sm font-medium text-white">{user.name}</span>
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest rounded-[2px] ${
                    user.role === 'admin'
                      ? 'border-[#E50914] bg-[#E50914]/15 text-[#FFFFFF]'
                      : 'border-[#46D369]/60 bg-[#46D369]/10 text-[#46D369]'
                  }`}
                >
                  {user.role === 'admin' ? 'ADMIN' : 'PATRON'}
                </span>
              </div>

              <Button
                variant="outlined"
                size="small"
                onClick={handleSignOut}
                startIcon={<LogOut className="h-4 w-4" />}
                sx={{
                  borderColor: '#2F2F2F',
                  color: '#FFFFFF',
                  '&:hover': { borderColor: '#E50914', backgroundColor: 'rgba(229, 9, 20, 0.1)' }
                }}
              >
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Button
                component={Link}
                href="/login"
                variant="outlined"
                size="small"
                sx={{
                  borderColor: '#3A3A3A',
                  color: '#FFFFFF',
                  '&:hover': { borderColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.06)' }
                }}
              >
                Sign In
              </Button>
              <Button
                component={Link}
                href="/register"
                variant="contained"
                color="primary"
                size="small"
              >
                Create Account
              </Button>
            </>
          )}
        </div>

        <IconButton
          aria-label="Open navigation menu"
          onClick={() => setMobileOpen(true)}
          className="md:hidden"
          sx={{ color: '#FFFFFF', borderRadius: '2px', border: '1px solid #2F2F2F' }}
        >
          <Menu className="h-5 w-5" />
        </IconButton>
      </div>

      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: 280,
              backgroundColor: '#141414',
              borderLeft: '1px solid #2F2F2F',
              borderRadius: 0
            }
          }
        }}
      >
        <div className="flex items-center justify-between border-b border-[#2F2F2F] px-5 py-4">
          <span className="border-l-4 border-[#E50914] pl-2.5 text-lg font-bold tracking-[0.12em]">
            STAGEPASS
          </span>
          <IconButton
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            sx={{ color: '#FFFFFF', borderRadius: '2px' }}
          >
            <X className="h-5 w-5" />
          </IconButton>
        </div>

        <div className="flex flex-col gap-2 p-5">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`border-l-2 px-3 py-2.5 text-sm font-medium rounded-[2px] ${
                  active
                    ? 'border-[#E50914] bg-[#1F1F1F] text-white'
                    : 'border-transparent text-[#B3B3B3] hover:bg-[#181818] hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {user ? (
            <div className="mt-4 border-t border-[#2F2F2F] pt-4">
              <p className="text-xs font-mono uppercase tracking-wider text-[#B3B3B3]">
                {user.role === 'admin' ? 'ADMIN' : 'PATRON'} // {user.email}
              </p>
              <Button
                fullWidth
                variant="outlined"
                onClick={handleSignOut}
                className="mt-3"
                sx={{ borderColor: '#2F2F2F', color: '#FFFFFF' }}
              >
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              <Button
                component={Link}
                href="/login"
                fullWidth
                variant="outlined"
                onClick={() => setMobileOpen(false)}
                sx={{ borderColor: '#3A3A3A', color: '#FFFFFF' }}
              >
                Sign In
              </Button>
              <Button
                component={Link}
                href="/register"
                fullWidth
                variant="contained"
                color="primary"
                onClick={() => setMobileOpen(false)}
              >
                Create Account
              </Button>
            </div>
          )}
        </div>
      </Drawer>
    </header>
  );
}
