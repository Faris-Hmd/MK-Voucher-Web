"use client";

import React, { useState, useEffect } from 'react';
import { fetchProfilesAPI, createVouchersAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, AlertCircle, Server, Clock, CheckCircle, Circle, Ticket, Key, ChevronDown, Database } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';
import { useLanguage } from '@/context/LanguageContext';

type Profile = { '.id': string; name: string };

export default function VouchersPage() {
  const { t, isRtl } = useLanguage();
  const { showAlert, showConfirm } = useModal();
  const [selectedProfile, setSelectedProfile] = useState<string>('');
  const [voucherCount, setVoucherCount] = useState('50');
  const [voucherLength, setVoucherLength] = useState('6');
  const [batchName, setBatchName] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [routerId, setRouterId] = useState<string>('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLengthDropdownOpen, setIsLengthDropdownOpen] = useState(false);

  const getProfileLimit = (p: Profile) => {
    const comment = (p as any).comment || '';
    if (comment.includes('LIMIT:')) {
      const parts = comment.split('|').map((s: string) => s.trim());
      const limitPart = parts.find((pt: string) => pt.startsWith('LIMIT:'));
      return limitPart ? `${limitPart.substring(limitPart.indexOf(':') + 1).trim()} MB` : t('vouchers.dataBased');
    }
    return null;
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
    }
  }, []);

  const { data: profilesList, error, mutate, isValidating } = useSWR(
    routerId ? ['vouchers-profiles', routerId] : null,
    async () => {
      const data = await fetchProfilesAPI();
      return Array.isArray(data) ? data : [];
    },
    {
      revalidateOnFocus: true,
      revalidateIfStale: true,
      dedupingInterval: 15000
    }
  );

  const profiles = profilesList || [];
  const isLoading = !profilesList && !error;

  useEffect(() => {
    if (profiles.length > 0 && !selectedProfile) {
      setSelectedProfile(profiles[0].name);
    }
  }, [profiles, selectedProfile]);

  const handleGenerate = () => {
    if (!selectedProfile) {
      showAlert(t('vouchers.selectionRequired'), t('vouchers.selectProfileFirst'), 'warning');
      return;
    }

    showConfirm(
      t('vouchers.generateVouchers'),
      t('vouchers.confirmGenerate')
        .replace('{count}', voucherCount)
        .replace('{length}', voucherLength)
        .replace('{profile}', selectedProfile),
      async () => {
        let limitBytesTotal: number | undefined;
        const selectedProfObj = profiles.find(p => p.name === selectedProfile);
        if (selectedProfObj && (selectedProfObj as any).comment) {
          const parts = (selectedProfObj as any).comment.split('|').map((s: string) => s.trim());
          const limitPart = parts.find((pt: string) => pt.startsWith('LIMIT:'));
          if (limitPart) {
            const mb = parseInt(limitPart.substring(limitPart.indexOf(':') + 1).trim(), 10);
            if (!isNaN(mb) && mb > 0) {
              limitBytesTotal = mb * 1024 * 1024;
            }
          }
        }
        setIsGenerating(true);
        try {
          const now = new Date();
          const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
          const comment = `${ts} | ${String(voucherCount).padStart(4, '0')}${batchName.trim() ? ` | NAME:${batchName.trim()}` : ''}`;
          const results = await createVouchersAPI(selectedProfile, parseInt(voucherCount), parseInt(voucherLength), comment, limitBytesTotal);
          showAlert(
            t('vouchers.generationComplete'),
            t('vouchers.doneGenerated')
              .replace('{count}', String(results.length))
              .replace('{profile}', selectedProfile),
            'success'
          );
          setBatchName('');
        } catch (err: any) {
          showAlert(t('vouchers.generationFailed'), err.message || t('vouchers.couldNotGenerate'), 'error');
        } finally {
          setIsGenerating(false);
        }
      }
    );
  };

  const selectedProfileObj = profiles.find(p => p.name === selectedProfile);
  const selectedLimit = selectedProfileObj ? getProfileLimit(selectedProfileObj) : null;

  if (!routerId) return null;

  if (isLoading && profiles.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <LoadingSpinner message={t('vouchers.loadingProfiles')} />
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          {t('vouchers.generateVouchers')}
        </h2>
        <button onClick={() => mutate()} disabled={isLoading || isValidating} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer' }}>
          {(isLoading || isValidating) ? (
            <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} />
          ) : (
            <RefreshCcw size={16} color="var(--primary)" />
          )}
        </button>
      </div>

      <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '20px' }}>
        {/* Profile Dropdown */}
        <div className="custom-select-container">
          <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            {t('vouchers.profileLabel')}
          </label>
          
          <button
            type="button"
            className={`custom-select-trigger ${isDropdownOpen ? 'open' : ''}`}
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            disabled={profiles.length === 0}
            style={{ opacity: profiles.length === 0 ? 0.6 : 1 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {selectedProfileObj ? (
                selectedLimit ? (
                  <Database size={16} color="var(--primary)" />
                ) : (
                  <Clock size={16} color="var(--accent)" />
                )
              ) : (
                <AlertCircle size={16} color="var(--text-muted)" />
              )}
              <span style={{ fontSize: '13px', fontWeight: '600' }}>
                {selectedProfile || t('vouchers.selectProfilePlaceholder')}
              </span>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {selectedProfileObj && (
                selectedLimit ? (
                  <span className="badge-data-limit">{selectedLimit}</span>
                ) : (
                  <span className="badge-time-limit">{t('vouchers.timeBased')}</span>
                )
              )}
              <ChevronDown
                size={18}
                style={{
                  transform: isDropdownOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.25s',
                  color: 'var(--text-muted)',
                }}
              />
            </div>
          </button>

          {isDropdownOpen && (
            <>
              {/* Invisible full-screen backdrop to handle click-outside */}
              <div
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 140,
                  cursor: 'default',
                }}
                onClick={() => setIsDropdownOpen(false)}
              />
              
              <div className="custom-select-options">
                {profiles.length === 0 ? (
                  <div style={{ padding: '12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    {t('vouchers.noProfilesFound')}
                  </div>
                ) : (
                  profiles.map(p => {
                    const isSelected = p.name === selectedProfile;
                    const limit = getProfileLimit(p);
                    return (
                      <button
                        key={p.name}
                        type="button"
                        className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          setSelectedProfile(p.name);
                          setIsDropdownOpen(false);
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          {limit ? (
                            <Database size={14} color={isSelected ? 'var(--primary)' : 'var(--text-muted)'} />
                          ) : (
                            <Clock size={14} color={isSelected ? 'var(--accent)' : 'var(--text-muted)'} />
                          )}
                          <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)' }}>
                            {p.name}
                          </span>
                        </div>
                        
                        {limit ? (
                          <span className="badge-data-limit">{limit}</span>
                        ) : (
                          <span className="badge-time-limit">{t('vouchers.timeBased')}</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>


        {/* Quantity & Length side-by-side */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{ flex: 1.2 }}>
            <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              {t('vouchers.quantityLabel')}
            </label>
            <div style={{ display: 'flex', alignItems: 'center', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--glass-border)', borderRadius: '12px', backgroundColor: 'var(--input-bg)', padding: '0 12px', height: '42px' }}>
              <input
                type="number"
                value={voucherCount}
                onChange={e => setVoucherCount(e.target.value)}
                style={{ flex: 1, fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', background: 'none', border: 'none', outline: 'none' }}
              />
            </div>
          </div>
          <div style={{ flex: 1, position: 'relative' }}>
            <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              {t('vouchers.lengthLabel')}
            </label>
            <button
              type="button"
              className={`custom-select-trigger ${isLengthDropdownOpen ? 'open' : ''}`}
              onClick={() => setIsLengthDropdownOpen(!isLengthDropdownOpen)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderWidth: '1.5px',
                borderStyle: 'solid',
                borderColor: 'var(--glass-border)',
                borderRadius: '12px',
                backgroundColor: 'var(--input-bg)',
                padding: '0 12px',
                height: '42px',
                cursor: 'pointer'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Key size={14} color="var(--primary)" />
                <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)' }}>
                  {voucherLength} {t('vouchers.digits')}
                </span>
              </div>
              <ChevronDown
                size={16}
                style={{
                  transform: isLengthDropdownOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.25s',
                  color: 'var(--text-muted)',
                }}
              />
            </button>

            {isLengthDropdownOpen && (
              <>
                <div
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 140,
                    cursor: 'default',
                  }}
                  onClick={() => setIsLengthDropdownOpen(false)}
                />
                
                <div 
                  className="custom-select-options"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    right: 0,
                    zIndex: 150,
                    maxHeight: '200px',
                    overflowY: 'auto'
                  }}
                >
                  {[5, 6, 7, 8].map(len => {
                    const isSelected = String(len) === voucherLength;
                    return (
                      <button
                        key={len}
                        type="button"
                        className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          setVoucherLength(String(len));
                          setIsLengthDropdownOpen(false);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '10px 12px',
                          border: 'none',
                          background: 'none',
                          cursor: 'pointer',
                          textAlign: isRtl ? 'right' : 'left'
                        }}
                      >
                        <Key size={12} color={isSelected ? 'var(--primary)' : 'var(--text-muted)'} />
                        <span style={{ fontSize: '13px', fontWeight: '600', color: isSelected ? 'var(--primary)' : 'var(--foreground)' }}>
                          {len} {t('vouchers.digits')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Batch Name (Optional) */}
        <div style={{ marginTop: '12px', marginBottom: '16px' }}>
          <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            {t('vouchers.batchNameLabel')}
          </label>
          <div style={{ display: 'flex', alignItems: 'center', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--glass-border)', borderRadius: '12px', backgroundColor: 'var(--input-bg)', padding: '0 12px', height: '42px' }}>
            <input
              type="text"
              value={batchName}
              onChange={e => setBatchName(e.target.value)}
              placeholder={t('vouchers.batchNamePlaceholder')}
              style={{ flex: 1, fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', background: 'none', border: 'none', outline: 'none' }}
            />
          </div>
        </div>
      </div>

      <button
        className="btn-primary"
        onClick={handleGenerate}
        disabled={!selectedProfile || isGenerating}
        style={{ width: '100%', opacity: (!selectedProfile || isGenerating) ? 0.5 : 1, display: 'flex', gap: '8px', justifyContent: 'center' }}
      >
        {isGenerating ? (
          <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: '#fff transparent transparent transparent' }} />
        ) : (
          <>
            <Ticket size={18} />
            {t('vouchers.generateBtn')
              .replace('{count}', voucherCount)
              .replace('{profile}', selectedProfile || t('vouchers.profileLabel'))}
          </>
        )}
      </button>
    </div>
  );
}
