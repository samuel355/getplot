import { useAuth } from '@clerk/clerk-expo';
import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { View, StyleSheet } from 'react-native';
import { Loading } from '../ui/Loading';

type Props = {
  children: ReactNode;
};

/**
 * Redirects unauthenticated users to sign-in (same as web middleware for protected routes).
 * Use a minimal loading indicator to avoid introducing extra hooks during auth checks.
 */
export function RequireAuth({ children }: Props) {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const routeSegments = segments as readonly string[];
  const isGuestPurchaseFlow =
    routeSegments.includes('checkout') ||
    (routeSegments.includes('plot') &&
      (routeSegments.includes('buy') || routeSegments.includes('reserve')));

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn && !isGuestPurchaseFlow) {
      router.replace('/(auth)/sign-in');
    }
  }, [isLoaded, isSignedIn, isGuestPurchaseFlow, router, segments]);

  // Always render children to avoid conditionally mounting/unmounting the navigation Stack
  // This keeps hook order stable. If the auth state isn't ready or user isn't signed in,
  // show a fullscreen loading overlay while redirecting to sign-in.
  const showOverlay = !isLoaded || (!isSignedIn && !isGuestPurchaseFlow);

  return (
    <>
      {children}
      {showOverlay && (
        <View style={styles.centerOverlay} pointerEvents="auto">
          <Loading fullScreen={false} label="Loading" />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  centerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.8)' },
});
