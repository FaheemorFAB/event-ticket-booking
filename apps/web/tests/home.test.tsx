import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';

describe('HomePage Foundation', () => {
  it('renders StagePass cinema branding without any pill-shaped elements', () => {
    const { container } = render(<HomePage />);

    expect(screen.getByText(/STAGEPASS/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');
  });
});
