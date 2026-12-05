import { useCallback, useState } from 'react';
import { AuthShell } from './AuthShell';
import { AuthModeSwitcher, type AuthMode } from './AuthModeSwitcher';
import { SignInForm } from './SignInForm';
import { SignUpForm } from './SignUpForm';

export function ProfileGuestAuth() {
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [pendingVerification, setPendingVerification] = useState(false);
  const isVerifying = mode === 'sign-up' && pendingVerification;

  const title = isVerifying
    ? 'Check your email'
    : mode === 'sign-in'
      ? 'Welcome back'
      : 'Create your account';
  const subtitle =
    isVerifying
      ? 'Enter the verification code we sent to finish creating your account.'
      : mode === 'sign-in'
      ? 'Sign in to buy plots, save favorites, and manage your account.'
      : 'Register to browse land, buy plots, and list properties.';

  const handleVerificationChange = useCallback((pending: boolean) => {
    setPendingVerification(pending);
  }, []);

  return (
    <AuthShell
      embedded
      compact
      title={title}
      subtitle={subtitle}
      headerExtra={
        isVerifying ? null : (
          <AuthModeSwitcher
            mode={mode}
            onChange={(nextMode) => {
              setPendingVerification(false);
              setMode(nextMode);
            }}
          />
        )
      }
    >
      {mode === 'sign-in' ? (
        <SignInForm onSwitchToSignUp={() => setMode('sign-up')} showSwitchLink />
      ) : (
        <SignUpForm
          onSwitchToSignIn={() => {
            setPendingVerification(false);
            setMode('sign-in');
          }}
          onVerificationChange={handleVerificationChange}
          showSwitchLink={!isVerifying}
        />
      )}
    </AuthShell>
  );
}
