import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Footer from './Footer';

describe('Footer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('links the brand back to the landing page', () => {
    render(<Footer />);

    expect(
      screen.getByRole('link', { name: 'Campus Rallye Admin' })
    ).toHaveAttribute('href', '/');
  });

  it('links to all public legal pages', () => {
    render(<Footer />);

    expect(screen.getByRole('link', { name: 'Impressum' })).toHaveAttribute(
      'href',
      '/impressum'
    );
    expect(
      screen.getByRole('link', { name: 'Datenschutzerklärung' })
    ).toHaveAttribute('href', '/datenschutz');
    expect(
      screen.getByRole('link', { name: 'Nutzungshinweise' })
    ).toHaveAttribute('href', '/nutzungshinweise');
  });

  it('shows the deployed commit and build date', () => {
    const sha = '48ce07c0123456789abcdef0123456789abcdef0';
    vi.stubEnv('NEXT_PUBLIC_COMMIT_SHA', sha);
    vi.stubEnv('NEXT_PUBLIC_BUILD_DATE', '2026-12-22');
    render(<Footer />);

    expect(
      screen.getByRole('link', { name: 'Version 48ce07c' })
    ).toHaveAttribute(
      'href',
      `https://github.com/DHBWLoerrach/campus-rallye-admin/commit/${sha}`
    );
    expect(screen.getByText(/22\.12\.2026/)).toBeInTheDocument();
  });

  it('shows a dev version when no commit is set', () => {
    // Docker passes missing build args as empty strings
    vi.stubEnv('NEXT_PUBLIC_COMMIT_SHA', '');
    render(<Footer />);

    expect(screen.getByText('Version dev')).toBeInTheDocument();
  });
});
