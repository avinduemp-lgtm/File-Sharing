import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ClientPortalView } from './components/ClientPortalView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import {
  googleSignIn,
  initAuth,
  logout,
  testConnection,
} from './lib/firebase';

export default function App() {
  const [urlShareId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  });

  const [previewShareId, setPreviewShareId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setAuthReady(true);
      },
      (existingUser) => {
        setUser(existingUser);
        setAccessToken(null);
        setAuthReady(true);
      }
    );
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  // Public Client Download Portal mode via ?share=...
  if (urlShareId) {
    return (
      <ErrorBoundary>
        <ClientPortalView shareId={urlShareId} />
      </ErrorBoundary>
    );
  }

  // Admin Preview mode of a Client Portal
  if (previewShareId) {
    return (
      <ErrorBoundary>
        <ClientPortalView
          shareId={previewShareId}
          isAdminPreview
          onExitPreview={() => setPreviewShareId(null)}
        />
      </ErrorBoundary>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-orange-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">
            Initializing Electro Metal Pressings Transfer Portal...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !accessToken) {
    return (
      <ErrorBoundary>
        <SignInView
          onSignIn={handleSignIn}
          isSigningIn={isSigningIn}
          authError={authError}
          needsTokenRefresh={Boolean(user && !accessToken)}
          userEmail={user?.email}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <DashboardView
        user={user}
        onSignOut={async () => {
          await logout();
          setUser(null);
          setAccessToken(null);
        }}
        onNeedReauth={() => {
          setAccessToken(null);
        }}
        onOpenPortalPreview={(shareId) => setPreviewShareId(shareId)}
      />
    </ErrorBoundary>
  );
}
