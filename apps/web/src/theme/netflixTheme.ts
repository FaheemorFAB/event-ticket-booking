import { createTheme } from '@mui/material/styles';

export const ZERO_PILL_RADIUS_PX = 4;

/**
 * Netflix-inspired dark cinema theme enforcing sharp architectural geometry
 * (2px-4px border radii) with zero pill capsules across all MUI components.
 */
export const netflixTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#E50914',
      light: '#F6121D',
      dark: '#B20710',
      contrastText: '#FFFFFF'
    },
    secondary: {
      main: '#B3B3B3',
      contrastText: '#141414'
    },
    background: {
      default: '#141414',
      paper: '#181818'
    },
    text: {
      primary: '#FFFFFF',
      secondary: '#B3B3B3'
    },
    success: {
      main: '#46D369'
    },
    warning: {
      main: '#F5C518'
    },
    error: {
      main: '#E50914'
    },
    divider: '#2F2F2F'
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
            backgroundColor: '#181818',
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
          backgroundColor: '#1F1F1F',
          '& .MuiOutlinedInput-input': {
            boxSizing: 'content-box'
          },
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#2F2F2F'
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#525252'
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#E50914',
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
