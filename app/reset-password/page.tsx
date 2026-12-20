import type { Metadata } from 'next';
import { PasswordResetScreen } from '../../components/password-reset-screen';

export const metadata: Metadata = {
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return <PasswordResetScreen />;
}
