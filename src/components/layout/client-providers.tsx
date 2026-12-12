'use client';

import { FirebaseProvider } from '@/hooks/use-firebase-context';

// This is a client-only component that ensures Firebase is initialized
// and its context is available to all client components in the app.
export function ClientProviders({ children }: { children: React.ReactNode }) {
  return <FirebaseProvider>{children}</FirebaseProvider>;
}
