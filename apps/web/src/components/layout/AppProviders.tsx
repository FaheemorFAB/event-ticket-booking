'use client';

import React, { useMemo } from 'react';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { createStagePassTheme } from '../../theme/netflixTheme';
import { AuthProvider } from '../../context/AuthContext';
import { ThemeModeProvider, useThemeMode } from '../../context/ThemeModeContext';

function ThemedShell({ children }: { children: React.ReactNode }) {
  const { mode } = useThemeMode();
  const theme = useMemo(() => createStagePassTheme(mode), [mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>{children}</AuthProvider>
    </ThemeProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeModeProvider initialMode="light">
        <ThemedShell>{children}</ThemedShell>
      </ThemeModeProvider>
    </AppRouterCacheProvider>
  );
}