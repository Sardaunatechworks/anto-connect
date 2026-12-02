import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../pages/auth/LoginPage';
import { PublicVerifyPage } from '../pages/verification/PublicVerifyPage';

describe('ANTO Connect Frontend Core UX & Attribution', () => {
  it('renders secure invitation-only Login screen with required attribution', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText('ANTO Connect')).toBeInTheDocument();
    expect(screen.getByLabelText(/Account Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Powered by Coding Technology of Coding Group PLC/i)
    ).toBeInTheDocument();
  });

  it('renders minimal zero-tracking Public QR Verification page', () => {
    render(
      <MemoryRouter initialEntries={['/verify-lookup']}>
        <Routes>
          <Route path="/verify-lookup" element={<PublicVerifyPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText(/AGCN Official Card Verification/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Opaque Verification Token/i)).toBeInTheDocument();
    expect(screen.getByText(/Zero Tracking/i)).toBeInTheDocument();
  });
});
