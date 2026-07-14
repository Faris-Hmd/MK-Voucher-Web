"use client";

import React, { useState } from 'react';
import { Ticket, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { EmailAuthProvider, linkWithCredential, signOut } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

interface SetPasswordScreenProps {
  email: string;
}

export default function SetPasswordScreen({ email }: SetPasswordScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('No user is currently signed in.');
      }

      // Link email/password credential to Google account
      const credential = EmailAuthProvider.credential(email, password);
      await linkWithCredential(user, credential);

      // Update Firestore user document
      const userRef = doc(db, 'users', email.toLowerCase().trim());
      await setDoc(userRef, { hasPassword: true }, { merge: true });

    } catch (err: any) {
      console.error('Error setting password:', err);
      let errMsg = err.message || 'Failed to save password.';
      if (err.code === 'auth/provider-already-linked') {
        // If already linked, just set Firestore flag
        try {
          const userRef = doc(db, 'users', email.toLowerCase().trim());
          await setDoc(userRef, { hasPassword: true }, { merge: true });
          return;
        } catch (dbErr: any) {
          errMsg = dbErr.message || 'Failed to update Firestore status.';
        }
      } else if (err.code === 'auth/requires-recent-login') {
        errMsg = 'Please sign out and sign in with Google again before setting a password.';
      }
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Error signing out:', err);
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
          position: 'relative',
          boxSizing: 'border-box'
        }}
      >
        {/* Logo/Icon */}
        <div style={{
          width: '56px',
          height: '56px',
          borderRadius: '14px',
          backgroundColor: 'var(--primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '20px',
          boxShadow: '0 8px 16px -4px rgba(var(--primary-rgb), 0.3)'
        }}>
          <Ticket size={28} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: '22px',
          fontWeight: 850,
          color: 'var(--foreground)',
          margin: '0 0 6px',
          letterSpacing: '-0.5px'
        }}>
          Secure Your Account
        </h1>
        
        {/* Subtitle */}
        <p style={{
          fontSize: '13px',
          color: 'var(--text-muted)',
          margin: '0 0 24px',
          lineHeight: 1.5
        }}>
          Set a password to sign in to your MIKMAN account from other devices (like phones) directly with your email, without needing Google.
        </p>

        {/* Error message */}
        {error && (
          <div style={{
            width: '100%',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.15)',
            borderRadius: '12px',
            padding: '12px 16px',
            marginBottom: '20px',
            fontSize: '12.5px',
            color: 'var(--danger)',
            textAlign: 'left',
            lineHeight: 1.4,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px'
          }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--danger)' }} />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSavePassword} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '12px', boxSizing: 'border-box' }}>
          
          {/* Email Info (read-only) */}
          <div style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            textAlign: 'left',
            padding: '10px 14px',
            backgroundColor: 'var(--secondary)',
            borderRadius: '10px',
            border: '1px solid var(--glass-border)',
            marginBottom: '4px'
          }}>
            Setting password for: <strong style={{ color: 'var(--foreground)' }}>{email}</strong>
          </div>

          {/* Password Input */}
          <div style={{ position: 'relative', width: '100%', textAlign: 'left', boxSizing: 'border-box' }}>
            <span style={{ 
              position: 'absolute', 
              left: '14px', 
              top: '50%', 
              transform: 'translateY(-50%)', 
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center'
            }}>
              <Lock size={18} />
            </span>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="New Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px 42px 12px 42px',
                borderRadius: '12px',
                border: '1.5px solid var(--glass-border)',
                backgroundColor: 'var(--input-bg)',
                color: 'var(--foreground)',
                fontSize: '14px',
                fontWeight: '600',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                border: 'none',
                background: 'none',
                padding: 0,
                display: 'flex',
                alignItems: 'center'
              }}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Confirm Password Input */}
          <div style={{ position: 'relative', width: '100%', textAlign: 'left', boxSizing: 'border-box' }}>
            <span style={{ 
              position: 'absolute', 
              left: '14px', 
              top: '50%', 
              transform: 'translateY(-50%)', 
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center'
            }}>
              <Lock size={18} />
            </span>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px 16px 12px 42px',
                borderRadius: '12px',
                border: '1.5px solid var(--glass-border)',
                backgroundColor: 'var(--input-bg)',
                color: 'var(--foreground)',
                fontSize: '14px',
                fontWeight: '600',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              height: '46px',
              backgroundColor: 'var(--primary)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '12px',
              fontSize: '14.5px',
              fontWeight: '750',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              transition: 'all 0.2s ease',
              boxSizing: 'border-box',
              marginTop: '4px',
              boxShadow: '0 4px 12px rgba(var(--primary-rgb), 0.15)'
            }}
          >
            {loading ? (
              <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: '2px solid #fff', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} className="animate-spin" />
            ) : (
              <span>Save & Continue</span>
            )}
          </button>
        </form>

        {/* Back Link */}
        <button
          type="button"
          onClick={handleSignOut}
          style={{
            marginTop: '24px',
            color: 'var(--text-muted)',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer',
            border: 'none',
            background: 'none',
            padding: 0
          }}
        >
          Sign Out / Go Back
        </button>
      </div>
    </div>
  );
}
