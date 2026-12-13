'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import { Button, Drawer, IconButton } from '@mui/material';
import { LogOut, Menu, Moon, ShieldCheck, Sun, Ticket, X } from 'lucide-react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useOptionalThemeMode } from '../../context/ThemeModeContext';

/**
 * Sticky StagePass navigation header with role-aware links, animated Light/Dark theme toggle,
 * clean typographic identity (zero pills), and mobile slide-over navigation drawer.
 */
export function CinemaNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useOptionalAuth();
  const themeMode = useOptionalThemeMode();
  const themeIconRef = useRef<HTMLSpanElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleToggleTheme = () => {
    if (!themeMode) return;
    themeMode.toggleMode();
    if (
      themeIconRef.current &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      gsap.fromTo(
        themeIconRef.current,
        { rotation: -140, scale: 0.65 },
        { rotation: 0, scale: 1, duration: 0.42, ease: 'back.out(2)', clearProps: 'transform' }
      );
    }
  };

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

  const renderThemeToggle = () => {
    if (!themeMode) return null;
    const isLight = themeMode.mode === 'light';
    return (
      <IconButton
        aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
        onClick={handleToggleTheme}
        size="small"
        sx={{
          border: '1px solid var(--border-subtle)',
          borderRadius: '4px',
          color: 'var(--text-primary)',
          backgroundColor: 'var(--bg-surface)',
          '&:hover': {
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-hover)'
          }
        }}
      >
        <span ref={themeIconRef} className="inline-flex">
          {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </span>
      </IconButton>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-overlay)] backdrop-blur-md transition-colors duration-200">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-3 border-l-4 border-[var(--brand-crimson)] pl-3 font-[family-name:var(--font-display)] text-2xl font-bold tracking-[0.06em] text-[var(--text-primary)] transition-opacity hover:opacity-85"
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
                        ? 'border-[var(--brand-crimson)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {renderThemeToggle()}

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <div className="flex items-center gap-2 text-sm">
                  {user.role === 'admin' ? (
                    <ShieldCheck className="h-4 w-4 text-[var(--brand-crimson)]" aria-hidden="true" />
                  ) : (
                    <Ticket className="h-4 w-4 text-[var(--status-available)]" aria-hidden="true" />
                  )}
                  <span className="font-medium text-[var(--text-primary)]">{user.name}</span>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <span
                    className={
                      user.role === 'admin'
                        ? 'font-medium text-[var(--brand-crimson)]'
                        : 'text-[var(--text-secondary)]'
                    }
                  >
                    {user.role === 'admin' ? 'Admin' : 'Patron'}
                  </span>
                </div>

                <Button
                  variant="outlined"
                  size="small"
                  onClick={handleSignOut}
                  startIcon={<LogOut className="h-4 w-4" />}
                  sx={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                    '&:hover': {
                      borderColor: 'var(--brand-crimson)',
                      backgroundColor: 'rgba(229, 9, 20, 0.08)'
                    }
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
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    '&:hover': {
                      borderColor: 'var(--text-primary)',
                      backgroundColor: 'var(--bg-hover)'
                    }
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
            sx={{
              color: 'var(--text-primary)',
              borderRadius: '4px',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <Menu className="h-5 w-5" />
          </IconButton>
        </div>
      </div>

      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: 280,
              backgroundColor: 'var(--bg-stage)',
              color: 'var(--text-primary)',
              borderLeft: '1px solid var(--border-subtle)',
              borderRadius: 0
            }
          }
        }}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <span className="border-l-4 border-[var(--brand-crimson)] pl-2.5 text-lg font-bold tracking-[0.12em]">
            STAGEPASS
          </span>
          <IconButton
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            sx={{ color: 'var(--text-primary)', borderRadius: '4px' }}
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
                    ? 'border-[var(--brand-crimson)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {user ? (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              <p className="text-xs text-[var(--text-secondary)]">
                {user.name} · {user.role === 'admin' ? 'Admin' : 'Patron'}
              </p>
              <Button
                fullWidth
                variant="outlined"
                onClick={handleSignOut}
                className="mt-3"
                sx={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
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
                sx={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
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