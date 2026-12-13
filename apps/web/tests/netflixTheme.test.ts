import { describe, expect, it } from 'vitest';
import {
  createStagePassTheme,
  netflixTheme,
  stagePassLightTheme,
  ZERO_PILL_RADIUS_PX
} from '../src/theme/netflixTheme';

describe('Netflix Cinema Theme Tokens & Zero-Pill Invariant', () => {
  it('defines Netflix obsidian palette and signature crimson primary action', () => {
    expect(netflixTheme.palette.mode).toBe('dark');
    expect(netflixTheme.palette.primary.main).toBe('#E50914');
    expect(netflixTheme.palette.background.default).toBe('#141414');
    expect(netflixTheme.palette.background.paper).toBe('#181818');
    expect(netflixTheme.typography.h1).toMatchObject({ fontWeight: 700 });
    expect(netflixTheme.typography.button).toMatchObject({ textTransform: 'none', fontWeight: 700 });
  });

  it('provides a warm bright gallery Light Mode theme with accessible contrast', () => {
    expect(stagePassLightTheme.palette.mode).toBe('light');
    expect(stagePassLightTheme.palette.background.default).toBe('#F7F5F0');
    expect(stagePassLightTheme.palette.background.paper).toBe('#FFFFFF');
    expect(stagePassLightTheme.palette.text.primary).toBe('#121212');
    expect(createStagePassTheme('light').palette.primary.main).toBe('#D90812');
    expect(createStagePassTheme('dark').palette.background.default).toBe('#141414');
  });

  it('enforces sharp rectangular geometry and forbids pill radii', () => {
    expect(ZERO_PILL_RADIUS_PX).toBeLessThanOrEqual(4);
    expect(netflixTheme.shape.borderRadius).toBe(4);
    expect(netflixTheme.components?.MuiButton?.styleOverrides?.root).toMatchObject({
      borderRadius: 4
    });
    expect(netflixTheme.components?.MuiChip?.styleOverrides?.root).toMatchObject({
      borderRadius: 2
    });
    expect(netflixTheme.components?.MuiOutlinedInput?.styleOverrides?.root).toMatchObject({
      '& .MuiOutlinedInput-input': {
        boxSizing: 'content-box'
      }
    });
  });
});
