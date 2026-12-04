import { useSignUp } from '@clerk/clerk-expo';
import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthMessage } from './AuthMessage';
import { AuthStepIndicator } from './AuthStepIndicator';
import { OAuthButtons } from './OAuthButtons';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { formatClerkError } from '../../lib/auth';
import { sendCompanyAlert } from '../../lib/notificationService';
import { colors, fontSize, spacing } from '../../constants/theme';

const SIGN_UP_STEPS = ['Your details', 'Verify email', 'Username'];

type Props = {
  onSwitchToSignIn?: () => void;
  showSwitchLink?: boolean;
  onVerificationChange?: (pending: boolean, email: string) => void;
};

export function SignUpForm({
  onSwitchToSignIn,
  showSwitchLink = true,
  onVerificationChange,
}: Props) {
  const { signUp, setActive, isLoaded } = useSignUp();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [usernameRequired, setUsernameRequired] = useState(false);
  const [code, setCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [message, setMessage] = useState<{
    text: string;
    variant: 'error' | 'success' | 'info';
  } | null>(null);

  const clearMessage = () => setMessage(null);

  useEffect(() => {
    onVerificationChange?.(pendingVerification, pendingVerification ? email : '');
  }, [pendingVerification, onVerificationChange]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const onSignUp = async () => {
    if (!isLoaded) return;
    clearMessage();
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      setMessage({ text: 'Please fill in all fields.', variant: 'error' });
      return;
    }
    if (password.length < 8) {
      setMessage({ text: 'Password must be at least 8 characters.', variant: 'error' });
      return;
    }
    setLoading(true);
    try {
      await signUp.create({
        emailAddress: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setPendingVerification(true);
      setResendCooldown(60);
      setMessage({
        text: 'We sent a verification code to your email.',
        variant: 'success',
      });
    } catch (e) {
      setMessage({ text: formatClerkError(e), variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const onResendCode = async () => {
    if (!isLoaded || !signUp) return;
    if (resendCooldown > 0) return;
    clearMessage();
    setLoading(true);
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setResendCooldown(60);
      setMessage({ text: 'A new verification code has been sent.', variant: 'success' });
    } catch (e) {
      setMessage({ text: formatClerkError(e), variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const onVerify = async () => {
    if (!isLoaded) return;
    clearMessage();
    if (!code.trim()) {
      setMessage({ text: 'Enter the code from your email.', variant: 'error' });
      return;
    }
    setLoading(true);
    try {
      const result = await signUp.attemptEmailAddressVerification({ code: code.trim() });
      const missingFields =
        'missingFields' in result && Array.isArray(result.missingFields)
          ? result.missingFields
          : [];

      if (missingFields.includes('username')) {
        setUsernameRequired(true);
        setMessage({
          text: 'Email verified. Choose a username to finish creating your account.',
          variant: 'success',
        });
        return;
      }

      if (result.status !== 'complete' || !result.createdSessionId) {
        const detail = missingFields.length
          ? ` Missing: ${missingFields.join(', ')}.`
          : '';
        setMessage({
          text: `Email verified, but account setup is incomplete.${detail} Please complete the required details and try again.`,
          variant: 'error',
        });
        return;
      }

      await setActive({ session: result.createdSessionId });

      sendCompanyAlert({
        subject: `New user signup needs authorization: ${firstName.trim()} ${lastName.trim()}`,
        message: [
          'New user signup needs authorization',
          `Name: ${firstName.trim()} ${lastName.trim()}`,
          `Email: ${email.trim()}`,
          'Source: Mobile app email signup',
          'Assign an approved role from the admin users dashboard.',
        ].join('\n'),
      }).catch((alertErr) => console.log('Signup company alert error:', alertErr));

      router.replace('/(tabs)/profile');
    } catch (e) {
      setMessage({ text: formatClerkError(e), variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const onCompleteUsername = async () => {
    if (!isLoaded || !signUp) return;
    clearMessage();
    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(normalizedUsername)) {
      setMessage({
        text: 'Choose a username with 3–30 lowercase letters, numbers, dots, underscores, or hyphens.',
        variant: 'error',
      });
      return;
    }

    setLoading(true);
    try {
      const result = await signUp.update({ username: normalizedUsername });
      if (result.status !== 'complete' || !result.createdSessionId) {
        setMessage({
          text: 'Your username was not accepted yet. Please choose another username.',
          variant: 'error',
        });
        return;
      }

      await setActive({ session: result.createdSessionId });
      sendCompanyAlert({
        subject: `New user signup needs authorization: ${firstName.trim()} ${lastName.trim()}`,
        message: [
          'New user signup needs authorization',
          `Name: ${firstName.trim()} ${lastName.trim()}`,
          `Username: ${normalizedUsername}`,
          `Email: ${email.trim()}`,
          'Source: Mobile app email signup',
          'Assign an approved role from the admin users dashboard.',
        ].join('\n'),
      }).catch((alertErr) => console.log('Signup company alert error:', alertErr));
      router.replace('/(tabs)/profile');
    } catch (e) {
      setMessage({ text: formatClerkError(e), variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthStepIndicator
        steps={SIGN_UP_STEPS}
        current={usernameRequired ? 2 : pendingVerification ? 1 : 0}
      />

      {message ? <AuthMessage message={message.text} variant={message.variant} /> : null}

      {!pendingVerification && (
        <OAuthButtons mode="sign-up" onError={(text) => setMessage({ text, variant: 'error' })} />
      )}

      {!pendingVerification ? (
        <>
          <View style={viewStyles.fields}>
            <View style={viewStyles.nameRow}>
              <View style={viewStyles.nameField}>
                <Input
                  label="First name"
                  value={firstName}
                  onChangeText={setFirstName}
                  autoComplete="given-name"
                  placeholder="First"
                  icon={<Ionicons name="person-outline" size={20} color={colors.textMuted} />}
                />
              </View>
              <View style={viewStyles.nameField}>
                <Input
                  label="Last name"
                  value={lastName}
                  onChangeText={setLastName}
                  autoComplete="family-name"
                  placeholder="Last"
                  icon={<Ionicons name="person-outline" size={20} color={colors.textMuted} />}
                />
              </View>
            </View>
            <Input
              label="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              icon={<Ionicons name="mail-outline" size={20} color={colors.textMuted} />}
            />
            <Input
              label="Password"
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              value={password}
              onChangeText={setPassword}
              placeholder="Min. 8 characters"
              icon={<Ionicons name="lock-closed-outline" size={20} color={colors.textMuted} />}
              rightIcon={
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.textMuted}
                />
              }
              onRightIconPress={() => setShowPassword((visible) => !visible)}
              rightIconAccessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              hint="Use at least 8 characters with letters and numbers."
            />
          </View>
          <Button title="Create account" onPress={onSignUp} loading={loading} fullWidth size="lg" style={{ marginTop: spacing.lg }} />
        </>
      ) : (
        <View style={viewStyles.actions}>
          <Text style={textStyles.verificationEmail}>
            Verification email: <Text style={textStyles.verificationEmailValue}>{email}</Text>
          </Text>
          {usernameRequired ? (
            <>
              <Input
                label="Choose a username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                keyboardType="default"
                textContentType="username"
                autoComplete="username"
                placeholder="e.g. ama.osei"
                icon={<Ionicons name="at-outline" size={20} color={colors.textMuted} />}
              />
              <Text style={textStyles.usernameHint}>
                Use 3–30 lowercase letters, numbers, dots, underscores, or hyphens.
              </Text>
              <Button
                title="Complete account"
                onPress={onCompleteUsername}
                loading={loading}
                fullWidth
                size="lg"
              />
            </>
          ) : (
            <>
              <Input
                label="Verification code"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                placeholder="6-digit code"
                maxLength={6}
                icon={<Ionicons name="shield-checkmark-outline" size={20} color={colors.textMuted} />}
              />
              <Button title="Verify email" onPress={onVerify} loading={loading} fullWidth size="lg" />
              <Button
                title={resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend code'}
                variant="ghost"
                onPress={onResendCode}
                loading={loading}
                disabled={resendCooldown > 0}
              />
            </>
          )}
          <Button
            title="Edit email"
            variant="outline"
            onPress={() => {
              clearMessage();
              setPendingVerification(false);
              setUsernameRequired(false);
              setCode('');
              setUsername('');
              setResendCooldown(0);
            }}
          />
        </View>
      )}

      {showSwitchLink && !pendingVerification && onSwitchToSignIn ? (
        <View style={viewStyles.footerRow}>
          <Text style={textStyles.footerPlain}>Already have an account? </Text>
          <Pressable onPress={onSwitchToSignIn}>
            <Text style={textStyles.link}>Sign in</Text>
          </Pressable>
        </View>
      ) : null}

      {showSwitchLink && !pendingVerification && !onSwitchToSignIn ? (
        <View style={viewStyles.footerRow}>
          <Text style={textStyles.footerPlain}>Already have an account? </Text>
          <Link href="/(auth)/sign-in">
            <Text style={textStyles.link}>Sign in</Text>
          </Link>
        </View>
      ) : null}
    </>
  );
}

export function getSignUpShellCopy(pendingVerification: boolean, email: string) {
  if (pendingVerification) {
    return {
      title: 'Check your email',
      subtitle: `We sent a 6-digit code to ${email || 'your email'}.`,
    };
  }
  return {
    title: 'Create your account',
    subtitle: 'Join Get One Plot to browse land, buy plots, and list properties.',
  };
}

const viewStyles = StyleSheet.create({
  fields: { gap: spacing.md },
  nameRow: { flexDirection: 'row', gap: spacing.md },
  nameField: { flex: 1 },
  actions: { gap: spacing.sm },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
});

const textStyles = StyleSheet.create({
  footerPlain: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  link: { color: colors.primaryAccent, fontWeight: '700' },
  verificationEmail: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    marginBottom: spacing.xs,
  },
  verificationEmailValue: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  usernameHint: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    marginTop: -spacing.xs,
  },
});
