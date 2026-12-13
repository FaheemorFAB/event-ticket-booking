import { createTheme, type Theme } from '@mui/material/styles';
import type { ThemeMode } from '../context/ThemeModeContext';

export const ZERO_PILL_RADIUS_PX = 4;

/**
 * Dual-mode StagePass MUI theme enforcing sharp architectural geometry (2px-4px border radii)
 * with zero pill capsules across warm gallery Light Mode and Netflix Obsidian Dark Mode.
 */
export function createStagePassTheme(mode: ThemeMode): Theme {
  const isLight = mode === 'light';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isLight ? '#D90812' : '#E50914',
        light: isLight ? '#E50914' : '#F6121D',
        dark: isLight ? '#B20710' : '#B20710',
        contrastText: '#FFFFFF'
      },
      secondary: {
        main: isLight ? '#57534E' : '#B3B3B3',
        contrastText: isLight ? '#FFFFFF' : '#141414'
      },
      background: {
        default: isLight ? '#F7F5F0' : '#141414',
        paper: isLight ? '#FFFFFF' : '#181818'
      },
      text: {
        primary: isLight ? '#121212' : '#FFFFFF',
        secondary: isLight ? '#57534E' : '#B3B3B3'
      },
      success: {
        main: isLight ? '#15803D' : '#46D369'
      },
      warning: {
        main: isLight ? '#B45309' : '#F5C518'
      },
      error: {
        main: isLight ? '#D90812' : '#E50914'
      },
      divider: isLight ? '#E2DDD3' : '#2F2F2F'
    },
    shape: {
      borderRadius: ZERO_PILL_RADIUS_PX
    },
    typography: {
      fontFamily: 'var(--font-sans), system-ui, -apple-system, sans-serif',
      h1: {
        fontFamily: 'var(--font-display), var(--font-sans), sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.025em'
      },
      h2: {
        fontFamily: 'var(--font-display), var(--font-sans), sans-serif',
        fontWeight: 700,
        letterSpacing: '-0.015em'
      },
      button: {
        textTransform: 'none',
        fontWeight: 700,
        letterSpacing: '0.01em'
      }
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 4,
            paddingInline: '18px',
            paddingBlock: '9px'
          }
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderRadius: 4
          }
        }
      },
      MuiInputLabel: {
        styleOverrides: {
          outlined: {
            '&.MuiInputLabel-shrink': {
              backgroundColor: 'var(--bg-surface)',
              paddingInline: '6px',
              marginLeft: '-4px'
            }
          }
        }
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 2,
            backgroundColor: isLight ? '#F3F1EC' : '#1F1F1F',
            '& .MuiOutlinedInput-input': {
              boxSizing: 'content-box'
            },
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: isLight ? '#D6D0C4' : '#2F2F2F'
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: isLight ? '#9E9689' : '#525252'
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: isLight ? '#D90812' : '#E50914',
              borderWidth: 2
            }
          }
        }
      },
      MuiTab: {
        styleOverrides: {
          root: {
            borderRadius: 0,
            textTransform: 'none',
            fontWeight: 600,
            letterSpacing: '0'
          }
        }
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 2
          }
        }
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 2
          }
        }
      }
    }
  });
}

export const netflixTheme = createStagePassTheme('dark');
export const stagePassLightTheme = createStagePassTheme('light');