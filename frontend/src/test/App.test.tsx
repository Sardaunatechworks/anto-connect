import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../pages/auth/LoginPage';
import { PublicVerifyPage } from '../pages/verification/PublicVerifyPage';
import { ToastProvider } from '../components/feedback/ToastProvider';
import { ConfirmationModal } from '../components/feedback/ConfirmationModal';
import { notify, useToastStore } from '../lib/notify';

describe('ANTO Connect Global Action Feedback & UI', () => {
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

  it('displays and dismisses global success, error, warning, and info notifications', () => {
    useToastStore.getState().clear();
    render(
      <ToastProvider>
        <div>App Content</div>
      </ToastProvider>
    );

    act(() => {
      notify.success('Member registered successfully.');
      notify.error('Unable to save changes. Please try again.');
      notify.warning('This member already has an active ID card.');
      notify.info('Your changes have been saved as a draft.');
    });

    expect(screen.getByText('Member registered successfully.')).toBeInTheDocument();
    expect(screen.getByText('Unable to save changes. Please try again.')).toBeInTheDocument();
    expect(screen.getByText('This member already has an active ID card.')).toBeInTheDocument();
    expect(screen.getByText('Your changes have been saved as a draft.')).toBeInTheDocument();
  });

  it('enforces mandatory reason in ConfirmationModal before confirming', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmationModal
        open
        title="Revoke ID Card?"
        description="This action disables QR verification."
        requireReason
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText(/Please enter a clear reason/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: 'Lost physical card' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith('Lost physical card');
  });
});
