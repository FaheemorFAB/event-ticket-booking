import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShaderSpotlightBackdrop } from '../src/components/visual/ShaderSpotlightBackdrop';

describe('ShaderSpotlightBackdrop', () => {
  it('mounts decorative WebGL shader canvas with graceful CSS fallback and aria-hidden', () => {
    const { container } = render(<ShaderSpotlightBackdrop intensity="medium" />);

    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('canvas')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');
  });
});
