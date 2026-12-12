import type { EventCategory } from '../types/api';

export interface EventArtworkMeta {
  src: string;
  alt: string;
  tagline: string;
}

export const HERO_STAGE_ARTWORK = '/images/hero-cinema.jpg';

const CATEGORY_ARTWORK_MAP: Record<EventCategory, EventArtworkMeta> = {
  concert: {
    src: '/images/category-concert.jpg',
    alt: 'Atmospherically lit live concert stage with crimson volumetric light arrays',
    tagline: 'LIVE SYMPHONY & TOURS'
  },
  conference: {
    src: '/images/category-conference.jpg',
    alt: 'Architectural dark slate keynote stage illuminated by geometric red rim lights',
    tagline: 'SUMMIT & KEYNOTE STAGE'
  },
  sports: {
    src: '/images/category-sports.jpg',
    alt: 'Night championship stadium arena under mist with perimeter crimson lights',
    tagline: 'CHAMPIONSHIP ARENA'
  },
  theatre: {
    src: '/images/category-theatre.jpg',
    alt: 'Luxury dark velvet opera theatre stage framed by a warm crimson spotlight beam',
    tagline: 'OPERA & STAGE PREMIERE'
  }
};

/**
 * Resolves curated local cinema key-art photography and editorial taglines by category.
 */
export function getEventArtwork(category: EventCategory): EventArtworkMeta {
  return CATEGORY_ARTWORK_MAP[category];
}
