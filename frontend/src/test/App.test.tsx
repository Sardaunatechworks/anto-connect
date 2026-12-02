import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../pages/auth/LoginPage';
import { PublicVerifyPage } from '../pages/verification/PublicVerifyPage';

describe('ANTO Connect Revamped UI & Attribution', () => {
  it('renders clean Login screen with password toggle, forgot password, and attribution', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText('ANTO Connect')).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Show password/i)).toBeInTheDocument();
    expect(screen.getByText(/Forgot password\?/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Powered by Coding Technology of Coding Group PLC/i)
    ).toBeInTheDocument();
  });

  it('renders clean ID Card Verification page with camera scan and manual lookup', () => {
    render(
      <MemoryRouter initialEntries={['/verify-lookup']}>
        <Routes>
          <Route path="/verify-lookup" element={<PublicVerifyPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText(/ID Card Verification/i)).toBeInTheDocument();
    expect(screen.getByText(/Scan QR Code with Camera/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Verification Reference/i)).toBeInTheDocument();
  });
});
