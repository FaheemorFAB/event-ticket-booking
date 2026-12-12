import { describe, expect, it } from 'vitest';
import { getEventArtwork, HERO_STAGE_ARTWORK } from '../src/lib/artwork';
import { EVENT_CATEGORIES } from '../src/types/api';

describe('Cinema Key-Art Registry', () => {
  it('provides distinct category artwork paths and taglines for every event category', () => {
    const paths = new Set<string>();

    for (const category of EVENT_CATEGORIES) {
      const artwork = getEventArtwork(category);
      expect(artwork.src).toBe(`/images/category-${category}.jpg`);
      expect(artwork.alt.length).toBeGreaterThan(10);
      expect(artwork.tagline.length).toBeGreaterThan(5);
      paths.add(artwork.src);
    }

    expect(paths.size).toBe(EVENT_CATEGORIES.length);
    expect(HERO_STAGE_ARTWORK).toBe('/images/hero-cinema.jpg');
  });
});
