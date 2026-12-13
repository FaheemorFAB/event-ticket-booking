'use client';

import React, { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import {
  Alert,
  Button,
  IconButton,
  InputAdornment,
  Tab,
  Tabs,
  TextField
} from '@mui/material';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError } from '../../lib/api/client';

gsap.registerPlugin(useGSAP);

interface AuthFormCardProps {
  initialMode?: 'login' | 'register';
  onSuccess?: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Netflix-styled Login / Registration card with underlined mode tabs, accessible validation,
 * GSAP entrance motion, and strictly rectangular architectural geometry.
 */
export function AuthFormCard({ initialMode = 'login', onSuccess }: AuthFormCardProps) {
  const { login, register } = useAuth();
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useGSAP(
    () => {
      if (!cardRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(cardRef.current, {
          y: 12,
          opacity: 0,
          duration: 0.4,
          ease: 'power3.out',
          clearProps: 'transform,opacity'
        });
      });
      return () => mm.revert();
    },
    { scope: cardRef, dependencies: [] }
  );

  const handleTabChange = (_event: React.SyntheticEvent, nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMessage(null);
  };

  const validateClient = (): string | null => {
    const trimmedEmail = email.trim();
    if (mode === 'register' && name.trim().length === 0) {
      return 'Full name is required to create an account.';
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }
    if (mode === 'register' && password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (mode === 'login' && password.length === 0) {
      return 'Password is required.';
    }
    return null;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const validationError = validateClient();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password });
      } else {
        await login({ email: email.trim(), password });
      }
      onSuccess?.();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to authenticate. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div ref={cardRef} className="flex w-full max-w-md flex-col items-center gap-6">
      <div className="text-center">
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
          {mode === 'login' ? 'Welcome back' : 'Create an account'}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {mode === 'login'
            ? 'Sign in to discover upcoming events and manage your tickets.'
            : 'Book concerts, sports, conferences, and live theatre on StagePass.'}
        </p>
      </div>

      <div className="w-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 p-7 shadow-[var(--shadow-card)] backdrop-blur-md rounded-[4px]">
        <div className="mb-5 border-b border-[var(--border-hairline)]">
          <Tabs
            value={mode}
            onChange={handleTabChange}
            variant="fullWidth"
            slotProps={{ indicator: { sx: { backgroundColor: 'var(--brand-crimson)', height: 3 } } }}
            aria-label="Authentication mode"
          >
            <Tab value="login" label="Sign In" />
            <Tab value="register" label="Create Account" />
          </Tabs>
        </div>

        {errorMessage && (
          <Alert
            severity="error"
            role="alert"
            className="mb-5 border border-[var(--brand-crimson)]/40 bg-[var(--brand-crimson)]/10 text-[var(--text-primary)]"
          >
            {errorMessage}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {mode === 'register' && (
            <TextField
              id="auth-name"
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
              autoComplete="name"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <User className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                    </InputAdornment>
                  )
                }
              }}
            />
          )}

          <TextField
            id="auth-email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            fullWidth
            autoComplete="email"
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Mail className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  </InputAdornment>
                )
              }
            }}
          />

          <TextField
            id="auth-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            fullWidth
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            helperText={mode === 'register' ? 'Minimum 8 characters' : undefined}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Lock className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="Toggle password visibility"
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                      size="small"
                      sx={{ borderRadius: '2px', color: 'var(--text-secondary)' }}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </IconButton>
                  </InputAdornment>
                )
              }
            }}
          />

        <Button
          type="submit"
          variant="contained"
          color="primary"
          size="large"
          fullWidth
          disabled={submitting}
          endIcon={<ArrowRight className="h-4 w-4" />}
          sx={{ mt: 1, py: 1.4, fontSize: '0.95rem' }}
        >
          {submitting
            ? mode === 'login'
              ? 'Signing In...'
              : 'Creating Account...'
            : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
        </Button>
      </form>
      </div>
    </div>
  );
}
