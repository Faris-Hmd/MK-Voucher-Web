"use client";

import React, { useState, useEffect } from 'react';
import { auth, db } from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  User, 
  EmailAuthProvider, 
  reauthenticateWithCredential, 
  updatePassword, 
  linkWithCredential 
} from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { 
  User as UserIcon, Lock, Mail, Key, Calendar, ShieldCheck, 
  AlertCircle, Copy, Check, Eye, EyeOff, Shield, Crown, Clock
} from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Copy UID notification
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.email) return;
    const userRef = doc(db, 'users', user.email.toLowerCase().trim());
    const unsubscribe = onSnapshot(userRef, (snapshot) => {
      if (snapshot.exists()) {
        setUserData(snapshot.data());
      }
    });
    return () => unsubscribe();
  }, [user]);

  if (isAuthLoading) {
    return <LoadingSpinner overlay message="Loading your account details..." />;
  }

  if (!user) {
    return (
      <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <AlertCircle size={48} style={{ margin: '0 auto 16px', color: 'var(--danger)' }} />
        <p>Please sign in to view your account details.</p>
      </div>
    );
  }

  const hasPassword = userData?.hasPassword === true;

  const handleCopyUid = () => {
    if (!user) return;
    navigator.clipboard.writeText(user.uid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setActionLoading(true);

    try {
      if (hasPassword) {
        if (!currentPassword) {
          setError('Please enter your current password.');
          setActionLoading(false);
          return;
        }
        // Re-authenticate user first
        const credential = EmailAuthProvider.credential(user.email!, currentPassword);
        await reauthenticateWithCredential(user, credential);
        
        // Update password
        await updatePassword(user, newPassword);
        setSuccess('Password updated successfully.');
      } else {
        // Link password credential
        const credential = EmailAuthProvider.credential(user.email!, newPassword);
        await linkWithCredential(user, credential);
        
        // Update Firestore
        const userRef = doc(db, 'users', user.email!.toLowerCase().trim());
        await setDoc(userRef, { hasPassword: true }, { merge: true });
        setSuccess('Password set and linked successfully. You can now use it on other devices!');
      }

      // Clear fields
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error('Password operation failed:', err);
      let msg = err.message || 'An error occurred. Please try again.';
      if (err.code === 'auth/wrong-password') {
        msg = 'Incorrect current password.';
      } else if (err.code === 'auth/requires-recent-login') {
        msg = 'Please sign out and sign in again before modifying your password credentials.';
      } else if (err.code === 'auth/provider-already-linked') {
        const userRef = doc(db, 'users', user.email!.toLowerCase().trim());
        await setDoc(userRef, { hasPassword: true }, { merge: true });
        msg = 'Your email provider is already configured. You can update your password directly next time.';
      }
      setError(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const getQuotaName = (quota?: string, maxRouters?: number) => {
    if (quota === 'free') return 'Free Trial';
    if (quota === 'quota1') return 'Quota 1 (10 Routers)';
    if (quota === 'quota2') return 'Quota 2 (20 Routers)';
    if (maxRouters) return `Custom (${maxRouters} Routers Limit)`;
    return 'Free';
  };

  const getRemainingDays = (expiresAt: any) => {
    if (!expiresAt) return null;
    try {
      const expiresAtDate = expiresAt.seconds 
        ? new Date(expiresAt.seconds * 1000) 
        : new Date(expiresAt);
      const diffTime = expiresAtDate.getTime() - Date.now();
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch (e) {
      return null;
    }
  };

  const days = getRemainingDays(userData?.expiresAt);

  return (
    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Title */}
      <div>
        <h2 style={{ fontSize: '11px', fontWeight: '750', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          Account Management
        </h2>
      </div>

      {/* Main Grid Content */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', 
        gap: '20px' 
      }}>
        {/* Left Side: Profile Summary & Metadata */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Card 1: User Profile Header */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '24px 20px', gap: '16px' }}>
            <div style={{
              width: '88px',
              height: '88px',
              borderRadius: '50%',
              overflow: 'hidden',
              border: '3px solid var(--primary)',
              boxShadow: '0 4px 14px rgba(var(--primary-rgb), 0.2)',
              backgroundColor: 'var(--secondary)'
            }}>
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt="Profile" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div style={{ width: '100%', height: '100%', backgroundColor: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '32px', fontWeight: 'bold' }}>
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '750', color: 'var(--foreground)' }}>
                {user.displayName || 'Network Admin'}
              </h3>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                <Mail size={14} /> {user.email}
              </span>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '20px',
              backgroundColor: user.emailVerified ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)',
              border: '1px solid ' + (user.emailVerified ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)')
            }}>
              <ShieldCheck size={14} color={user.emailVerified ? '#22c55e' : '#ef4444'} />
              <span style={{ fontSize: '11.5px', fontWeight: '750', color: user.emailVerified ? '#22c55e' : '#ef4444' }}>
                {user.emailVerified ? 'Approved Admin' : 'Email Unverified'}
              </span>
            </div>
          </div>

          {/* Card 2: Account Details & Metadata */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Crown size={16} color="var(--primary)" /> Subscription Details
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
              {/* Plan Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Subscription Plan</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '700' }}>
                  {getQuotaName(userData?.quota, userData?.maxRouters)}
                </span>
              </div>

              {/* Expiry Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Days Remaining</span>
                <span style={{ 
                  fontSize: '12.5px', 
                  color: userData?.expiresAt ? (days !== null && days > 3 ? 'var(--primary)' : 'var(--danger)') : '#22c55e', 
                  fontWeight: '750' 
                }}>
                  {userData?.expiresAt 
                    ? (days !== null && days > 0 ? `${days} days remaining` : 'Expired')
                    : 'Lifetime / Continuous'}
                </span>
              </div>

              {/* Join Date Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Joined Date</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '600' }}>
                  {user.metadata?.creationTime 
                    ? new Date(user.metadata.creationTime).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                    : 'Unknown'}
                </span>
              </div>

              {/* Last Login Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Last Signed In</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '600' }}>
                  {user.metadata?.lastSignInTime 
                    ? new Date(user.metadata.lastSignInTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                    : 'Unknown'}
                </span>
              </div>

              {/* Login Method Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Auth Method</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '700', textTransform: 'capitalize' }}>
                  {user.providerData?.[0]?.providerId ? user.providerData[0].providerId.replace('.com', '') : 'Google'}
                </span>
              </div>

              {/* UID Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>User ID</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-muted)', fontWeight: '600' }}>
                    {user.uid.substring(0, 10)}...
                  </span>
                  <button 
                    onClick={handleCopyUid}
                    title="Copy UID"
                    style={{
                      padding: '4px',
                      borderRadius: '4px',
                      backgroundColor: 'var(--secondary)',
                      border: '1px solid var(--glass-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    {copied ? <Check size={12} color="#22c55e" /> : <Copy size={12} color="var(--text-muted)" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Security / Password Form */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={16} color="var(--primary)" /> Password Credentials
            </h3>

            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
              {hasPassword 
                ? "Update your email password. This password allows you to bypass Google login on other phones or browsers."
                : "Create a password for your account email so you can sign in directly with email & password on other platforms."
              }
            </p>

            {/* Error Message */}
            {error && (
              <div style={{
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.15)',
                borderRadius: '10px',
                padding: '10px 14px',
                fontSize: '12px',
                color: 'var(--danger)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                lineHeight: 1.4
              }}>
                <AlertCircle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            {/* Success Message */}
            {success && (
              <div style={{
                backgroundColor: 'rgba(34, 197, 94, 0.08)',
                border: '1px solid rgba(34, 197, 94, 0.15)',
                borderRadius: '10px',
                padding: '10px 14px',
                fontSize: '12px',
                color: '#22c55e',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                lineHeight: 1.4
              }}>
                <ShieldCheck size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleUpdatePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Current Password - Only if user has password already */}
              {hasPassword && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span className="label">Current Password</span>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPass ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      disabled={actionLoading}
                      className="input-field"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              )}

              {/* New Password */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span className="label">{hasPassword ? "New Password" : "Password"}</span>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPass ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    disabled={actionLoading}
                    className="input-field"
                    style={{ paddingRight: '40px' }}
                  />
                  {!hasPassword && (
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted)',
                        cursor: 'pointer'
                      }}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  )}
                </div>
              </div>

              {/* Confirm Password */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span className="label">Confirm {hasPassword ? "New Password" : "Password"}</span>
                <input
                  type={showPass ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  disabled={actionLoading}
                  className="input-field"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={actionLoading}
                className="btn-primary"
                style={{ height: '42px', padding: 0, marginTop: '8px', cursor: actionLoading ? 'not-allowed' : 'pointer' }}
              >
                {actionLoading ? (
                  <div className="spinner" style={{ width: '18px', height: '18px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 1s linear infinite' }} />
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Key size={16} /> {hasPassword ? "Change Password" : "Set Password"}
                  </span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
