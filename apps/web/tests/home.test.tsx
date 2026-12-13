import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';

describe('HomePage Foundation', () => {
  it('renders full-bleed StagePass landing hero, mood categories, and zero pill elements', () => {
    const { container } = render(<HomePage />);

    expect(screen.getByText(/STAGEPASS/i)).toBeInTheDocument();
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent(/go see something live\./i);
    expect(screen.getAllByRole('link', { name: /create an account/i })[0]).toHaveAttribute(
      'href',
      '/register'
    );
    expect(screen.getByRole('link', { name: /^sign in$/i })).toHaveAttribute('href', '/login');
    expect(screen.getByText(/whatever you’re in the mood for/i)).toBeInTheDocument();
    expect(screen.getByText(/no queues, no fuss\./i)).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('rounded-full');
  });
});
