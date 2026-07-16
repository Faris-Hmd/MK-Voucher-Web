'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

/**
 * Handles the OAuth redirect from Supabase after Google sign-in.
 * Supabase sends the user back to /auth/callback with the PKCE code in the URL query.
 * This component exchanges the code for a session and then redirects to the main app.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleExchange = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');

        if (code) {
          console.log('[AuthCallback] Exchanging authorization code for session...');
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        }

        // Redirect to homepage once session is established
        router.push('/');
      } catch (err: any) {
        console.error('[AuthCallback] Error during code exchange:', err);
        setError(err.message || 'Failed to complete authentication.');
      }
    };

    handleExchange();
  }, [router]);

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '100dvh',
      backgroundColor: 'var(--background)',
      flexDirection: 'column',
      gap: '16px'
    }}>
      {error ? (
        <div style={{ textAlign: 'center', padding: '24px' }}>
          <p style={{ color: 'rgba(239, 68, 68, 0.9)', fontSize: '14px', fontWeight: '700', marginBottom: '8px' }}>
            Sign-in failed
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '12.5px', maxWidth: '300px', lineHeight: 1.4 }}>
            {error}
          </p>
          <button 
            onClick={() => router.push('/')}
            style={{
              marginTop: '16px',
              padding: '8px 16px',
              backgroundColor: 'var(--primary)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Go back to Login
          </button>
        </div>
      ) : (
        <>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            border: '3px solid var(--primary)',
            borderTopColor: 'transparent',
            animation: 'spin 0.8s linear infinite'
          }} />
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', fontWeight: '600' }}>
            Completing sign-in...
          </p>
        </>
      )}
    </div>
  );
}
