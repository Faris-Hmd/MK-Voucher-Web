"use client";

import React, { useState } from 'react';
import { Ticket } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { signInWithPopup } from 'firebase/auth';

interface SignInProps {
  onSuccess?: () => void;
}

export default function SignIn({ onSuccess }: SignInProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error("Sign-in error:", err);
      // Handle closed popup specifically or general error
      if (err.code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing. Please try again.');
      } else {
        setError(err.message || 'An error occurred during Google sign-in.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100dvh',
      backgroundColor: 'var(--background)',
      padding: '24px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Background ambient glows */}
      <div style={{
        position: 'absolute',
        width: '300px',
        height: '300px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(var(--primary-rgb), 0.15) 0%, transparent 70%)',
        top: '-10%',
        right: '-10%',
        zIndex: 0,
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        width: '400px',
        height: '400px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(168, 85, 247, 0.1) 0%, transparent 70%)',
        bottom: '-10%',
        left: '-10%',
        zIndex: 0,
        pointerEvents: 'none'
      }} />

      <div 
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '40px 32px',
          borderRadius: '24px',
          border: '1px solid var(--glass-border)',
          background: 'var(--glass-bg)',
          backdropFilter: 'blur(20px)',
          boxShadow: 'var(--shadow-xl)',
          maxWidth: '400px',
          width: '100%',
          textAlign: 'center',
          zIndex: 1,
          position: 'relative'
        }}
      >
        {/* Logo/Icon */}
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '16px',
          backgroundColor: 'var(--primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '24px',
          boxShadow: '0 8px 16px -4px rgba(var(--primary-rgb), 0.3)'
        }}>
          <Ticket size={32} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: '24px',
          fontWeight: 800,
          color: 'var(--foreground)',
          margin: '0 0 8px',
          letterSpacing: '-0.5px'
        }}>
          MIKMAN
        </h1>
        
        {/* Subtitle */}
        <p style={{
          fontSize: '14px',
          color: 'var(--text-muted)',
          margin: '0 0 32px',
          lineHeight: 1.5
        }}>
          Sign in with your Google account to access and manage your hotspot network gateway.
        </p>

        {/* Error message */}
        {error && (
          <div style={{
            width: '100%',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            borderRadius: '12px',
            padding: '12px 16px',
            marginBottom: '24px',
            fontSize: '13px',
            color: 'var(--danger)',
            textAlign: 'left',
            lineHeight: 1.4
          }}>
            {error}
          </div>
        )}

        {/* Google Sign In Button */}
        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            width: '100%',
            height: '48px',
            backgroundColor: '#ffffff',
            border: '1px solid #dadce0',
            borderRadius: '12px',
            color: '#3c4043',
            fontSize: '15px',
            fontWeight: '600',
            cursor: loading ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.2s, box-shadow 0.2s',
            boxShadow: '0 2px 4px 0 rgba(0,0,0,0.05)',
            position: 'relative'
          }}
          onMouseEnter={(e) => {
            if (!loading) {
              e.currentTarget.style.backgroundColor = '#f8f9fa';
              e.currentTarget.style.boxShadow = '0 4px 8px 0 rgba(0,0,0,0.08)';
            }
          }}
          onMouseLeave={(e) => {
            if (!loading) {
              e.currentTarget.style.backgroundColor = '#ffffff';
              e.currentTarget.style.boxShadow = '0 2px 4px 0 rgba(0,0,0,0.05)';
            }
          }}
        >
          {loading ? (
            <div className="spinner" style={{ width: '20px', height: '20px', borderRadius: '50%', border: '2px solid var(--primary)', borderTopColor: 'transparent' }}></div>
          ) : (
            <>
              {/* SVG Google Icon */}
              <svg width="18" height="18" viewBox="0 0 18 18" style={{ display: 'block' }}>
                <path fill="#EA4335" d="M9 3.58c1.12 0 2.12.39 2.92 1.15l2.17-2.17C12.78.88 11 0 9 0 5.5 0 2.52 2 1.03 4.93l2.85 2.22C4.55 4.9 6.57 3.58 9 3.58z" />
                <path fill="#4285F4" d="M17.64 9.2c0-.62-.06-1.22-.16-1.8H9v3.4h4.84c-.21 1.12-.84 2.07-1.79 2.7l2.78 2.16c1.63-1.5 2.57-3.71 2.57-6.46z" />
                <path fill="#FBBC05" d="M3.88 10.78a5.54 5.54 0 0 1 0-3.56L1.03 5A9 9 0 0 0 1 9a9 9 0 0 0 .03 4l2.85-2.22z" />
                <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.78-2.16c-.77.52-1.76.83-3.18.83-2.43 0-4.45-1.32-5.18-3.56l-2.85 2.22C2.52 16 5.5 18 9 18z" />
              </svg>
              <span>Continue with Google</span>
            </>
          )}
        </button>

        {/* Footer info */}
        <p style={{
          fontSize: '11px',
          color: 'var(--text-muted)',
          marginTop: '32px',
          marginBottom: 0
        }}>
          Authorized access only. Security protocols active.
        </p>
      </div>
    </div>
  );
}
