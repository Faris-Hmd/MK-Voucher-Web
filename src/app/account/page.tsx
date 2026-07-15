"use client";

import React, { useState, useEffect } from 'react';
import { auth, db } from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  User, 
  EmailAuthProvider, 
  reauthenticateWithCredential, 
  updatePassword, 
  linkWithCredential,
  signOut
} from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { 
  User as UserIcon, Lock, Mail, Key, Calendar, ShieldCheck, 
  AlertCircle, Copy, Check, Eye, EyeOff, Shield, Crown, Clock,
  LogOut
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function AccountPage() {
  const { t, isRtl } = useLanguage();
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

  // Subscription plans selected for change/renewal
  const [selectedPlan, setSelectedPlan] = useState('quota1');
  const [selectedDuration, setSelectedDuration] = useState('3m');

  useEffect(() => {
    if (userData?.quota && (userData.quota === 'quota1' || userData.quota === 'quota2')) {
      setSelectedPlan(userData.quota);
    } else {
      setSelectedPlan('quota1');
    }
  }, [userData]);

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
    return <LoadingSpinner overlay message={t('account.loadingDetails')} />;
  }

  if (!user) {
    return (
      <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <AlertCircle size={48} style={{ margin: '0 auto 16px', color: 'var(--danger)' }} />
        <p>{t('account.signInRequired')}</p>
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
      setError(t('account.passwordMinLengthError'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('account.passwordsDoNotMatchError'));
      return;
    }

    setActionLoading(true);

    try {
      if (hasPassword) {
        if (!currentPassword) {
          setError(t('account.enterCurrentPasswordError'));
          setActionLoading(false);
          return;
        }
        // Re-authenticate user first
        const credential = EmailAuthProvider.credential(user.email!, currentPassword);
        await reauthenticateWithCredential(user, credential);
        
        // Update password
        await updatePassword(user, newPassword);
        setSuccess(t('account.passwordUpdateSuccess'));
      } else {
        // Link password credential
        const credential = EmailAuthProvider.credential(user.email!, newPassword);
        await linkWithCredential(user, credential);
        
        // Update Firestore
        const userRef = doc(db, 'users', user.email!.toLowerCase().trim());
        await setDoc(userRef, { hasPassword: true }, { merge: true });
        setSuccess(t('account.passwordSetSuccess'));
      }

      // Clear fields
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error('Password operation failed:', err);
      let msg = err.message || t('account.errorDefault');
      if (err.code === 'auth/wrong-password') {
        msg = t('account.errorWrongPassword');
      } else if (err.code === 'auth/requires-recent-login') {
        msg = t('account.errorRecentLogin');
      } else if (err.code === 'auth/provider-already-linked') {
        const userRef = doc(db, 'users', user.email!.toLowerCase().trim());
        await setDoc(userRef, { hasPassword: true }, { merge: true });
        msg = t('account.errorProviderLinked');
      }
      setError(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const getQuotaName = (quota?: string, maxRouters?: number) => {
    if (quota === 'free') return t('account.planFree');
    if (quota === 'quota1') return t('account.planQuota1');
    if (quota === 'quota2') return t('account.planQuota2');
    if (maxRouters) return t('account.planCustom').replace('{count}', String(maxRouters));
    return isRtl ? 'تجريبي' : 'Free';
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
          {t('account.management')}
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
                {user.emailVerified ? t('account.approvedAdmin') : t('account.statusUnverified')}
              </span>
            </div>

            <button
              onClick={async () => {
                if (window.confirm(t('account.signOutConfirmDesc'))) {
                  try {
                    await signOut(auth);
                  } catch (err) {
                    console.error('Logout failed:', err);
                  }
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                padding: '10px 16px',
                marginTop: '12px',
                borderRadius: '10px',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.18)',
                color: '#ef4444',
                fontSize: '13px',
                fontWeight: '750',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
                e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.18)';
              }}
            >
              <LogOut size={15} />
              {t('account.signOutBtn')}
            </button>
          </div>

          {/* Card 2: Account Details & Metadata */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Crown size={16} color="var(--primary)" /> {t('account.subscriptionDetails')}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
              {/* Plan Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{t('account.fieldPlan')}</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '700' }}>
                  {getQuotaName(userData?.quota, userData?.maxRouters)}
                </span>
              </div>

              {/* Expiry Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{t('account.fieldDaysLeft')}</span>
                <span style={{ 
                  fontSize: '12.5px', 
                  color: userData?.expiresAt ? (days !== null && days > 3 ? 'var(--primary)' : 'var(--danger)') : '#22c55e', 
                  fontWeight: '750' 
                }}>
                  {userData?.expiresAt 
                    ? (days !== null && days > 0 ? `${days} ${t('account.daysLeftSuffix')}` : t('account.expired'))
                    : t('account.lifetime')}
                </span>
              </div>

              {/* Join Date Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{t('account.fieldJoined')}</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '600' }}>
                  {user.metadata?.creationTime 
                    ? new Date(user.metadata.creationTime).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                    : t('account.unknown')}
                </span>
              </div>

              {/* Last Login Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{t('account.fieldLastLogin')}</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '600' }}>
                  {user.metadata?.lastSignInTime 
                    ? new Date(user.metadata.lastSignInTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                    : t('account.unknown')}
                </span>
              </div>

              {/* Login Method Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid var(--glass-border)' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{t('account.fieldProvider')}</span>
                <span style={{ fontSize: '12.5px', color: 'var(--foreground)', fontWeight: '700', textTransform: 'capitalize' }}>
                  {user.providerData?.[0]?.providerId ? user.providerData[0].providerId.replace('.com', '') : 'Google'}
                </span>
              </div>

              {/* UID Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{t('account.fieldAccountId')}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-muted)', fontWeight: '600' }}>
                    {user.uid.substring(0, 10)}...
                  </span>
                  <button 
                    onClick={handleCopyUid}
                    title={t('account.copyUid')}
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

          {/* Card 3: Renew or Upgrade Plan */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={16} color="var(--primary)" /> {t('account.renewUpgradeTitle')}
            </h3>

            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
              {t('account.renewUpgradeDesc')}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '4px' }}>
              {/* Select Plan */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span className="label" style={{ fontSize: '12px' }}>{t('account.selectPlanLabel')}</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[
                    { id: 'quota1', label: t('account.planQuota1') },
                    { id: 'quota2', label: t('account.planQuota2') }
                  ].map((p) => {
                    const isSelected = selectedPlan === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlan(p.id)}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
                          backgroundColor: isSelected ? 'rgba(var(--primary-rgb), 0.15)' : 'var(--secondary)',
                          color: isSelected ? 'var(--primary)' : 'var(--foreground)',
                          fontSize: '12.5px',
                          fontWeight: isSelected ? '700' : '500',
                          cursor: 'pointer',
                          textAlign: isRtl ? 'right' : 'left',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          width: '100%',
                          transition: 'background-color 0.2s, border-color 0.2s'
                        }}
                      >
                        <span>{p.label}</span>
                        {isSelected && (
                          <span style={{ 
                            width: '8px', 
                            height: '8px', 
                            borderRadius: '50%', 
                            backgroundColor: 'var(--primary)',
                            boxShadow: '0 0 8px var(--primary)'
                          }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Select Duration */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span className="label" style={{ fontSize: '12px' }}>{t('account.selectDurationLabel')}</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                  {[
                    { id: '1m', label: t('account.durationText1m') },
                    { id: '3m', label: t('account.durationText3m') },
                    { id: '6m', label: t('account.durationText6m') },
                    { id: '12m', label: t('account.durationText12m') }
                  ].map((dur) => {
                    const isSelected = selectedDuration === dur.id;
                    return (
                      <button
                        key={dur.id}
                        type="button"
                        onClick={() => setSelectedDuration(dur.id)}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: isSelected ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
                          backgroundColor: isSelected ? 'rgba(var(--primary-rgb), 0.15)' : 'var(--secondary)',
                          color: isSelected ? 'var(--primary)' : 'var(--foreground)',
                          fontSize: '12.5px',
                          fontWeight: isSelected ? '700' : '500',
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'background-color 0.2s, border-color 0.2s'
                        }}
                      >
                        {dur.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* WhatsApp Request Button */}
              <button
                type="button"
                onClick={() => {
                  const phone = '249966626693';
                  // Get plan display name
                  let planName = '';
                  if (selectedPlan === 'free') planName = t('account.planFree');
                  else if (selectedPlan === 'quota1') planName = t('account.planQuota1');
                  else if (selectedPlan === 'quota2') planName = t('account.planQuota2');
                  else planName = t('account.planCustom').replace('{count}', isRtl ? 'مخصص' : 'Custom');

                  // Get duration name
                  let durationName = '';
                  if (selectedDuration === '1m') durationName = t('account.durationText1m');
                  else if (selectedDuration === '3m') durationName = t('account.durationText3m');
                  else if (selectedDuration === '6m') durationName = t('account.durationText6m');
                  else if (selectedDuration === '12m') durationName = t('account.durationText12m');

                  // Check if user is renewing their current plan or requesting a new one
                  const isRenewal = userData?.quota === selectedPlan;
                  const template = isRenewal ? t('account.waRenewMessage') : t('account.waRequestMessage');

                  const text = template
                    .replace('{email}', user.email || '')
                    .replace('{plan}', planName)
                    .replace('{duration}', durationName);

                  const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
                  window.open(waUrl, '_blank');
                }}
                className="btn-primary"
                style={{
                  height: '42px',
                  padding: 0,
                  marginTop: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  backgroundColor: '#25D366',
                  borderColor: '#25D366',
                  color: '#fff'
                }}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.249 8.477 3.517 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.37 9.864-9.799.002-2.63-1.023-5.101-2.885-6.965C16.528 2.01 14.069.993 11.999.993c-5.462 0-9.881 4.379-9.885 9.808-.002 1.776.475 3.51 1.379 5.02L2.5 21.5l5.96-1.566zM17.18 14.39c-.284-.143-1.682-.83-1.943-.926-.262-.096-.452-.143-.642.143-.19.284-.736.926-.902 1.114-.167.189-.333.213-.618.071-.284-.142-1.202-.442-2.29-1.411-.847-.756-1.42-1.69-1.586-1.974-.167-.284-.018-.438.124-.579.129-.127.284-.331.427-.497.143-.166.19-.284.285-.474.095-.19.047-.355-.024-.497-.071-.142-.642-1.547-.88-2.119-.23-.556-.465-.48-.642-.489-.166-.008-.356-.01-.546-.01-.19 0-.5.071-.76.355-.262.284-1 .978-1 2.387 0 1.41 1.02 2.775 1.164 2.965.143.19 2.008 3.067 4.865 4.302.68.294 1.21.469 1.624.6.683.218 1.305.187 1.797.114.548-.082 1.682-.688 1.92-1.352.237-.665.237-1.235.166-1.352-.071-.118-.262-.19-.546-.333z"/>
                </svg>
                {t('account.waBtn')}
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Security / Password Form */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '750', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={16} color="var(--primary)" /> {t('account.passwordCredentials')}
            </h3>

            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
              {hasPassword 
                ? t('account.passwordDescUpdate')
                : t('account.passwordDescCreate')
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
                  <span className="label">{t('account.currentPassword')}</span>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPass ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder={t('account.enterCurrentPasswordPlaceholder')}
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
                <span className="label">{hasPassword ? t('account.newPassword') : t('account.password')}</span>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPass ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('account.passwordMinLengthPlaceholder')}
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
                <span className="label">{hasPassword ? t('account.confirmNewPassword') : t('account.confirmPassword')}</span>
                <input
                  type={showPass ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('account.reEnterPasswordPlaceholder')}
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
                    <Key size={16} /> {hasPassword ? t('account.changePasswordBtn') : t('account.setPasswordBtn')}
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
