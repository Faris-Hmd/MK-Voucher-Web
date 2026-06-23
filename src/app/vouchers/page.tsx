"use client";

import React, { useState, useEffect } from 'react';
import { fetchProfilesAPI, createVouchersAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, AlertCircle, Server, Clock, CheckCircle, Circle, Ticket, Key } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';

type Profile = { '.id': string; name: string };

export default function VouchersPage() {
  const { showAlert, showConfirm } = useModal();
  const [selectedProfile, setSelectedProfile] = useState<string>('');
  const [voucherCount, setVoucherCount] = useState('50');
  const [voucherLength, setVoucherLength] = useState('6');
  const [isGenerating, setIsGenerating] = useState(false);
  const [routerId, setRouterId] = useState<string>('');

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
      showAlert('Selection Required', 'Select a profile first.', 'warning');
      return;
    }

    showConfirm(
      'Generate Vouchers',
      `Are you sure you want to generate ${voucherCount} vouchers with length ${voucherLength} for profile "${selectedProfile}"?`,
      async () => {
        let limitBytesTotal: number | undefined;
        const selectedProfObj = profiles.find(p => p.name === selectedProfile);
        if (selectedProfObj && (selectedProfObj as any).comment) {
          const parts = (selectedProfObj as any).comment.split('|');
          const limitPart = parts.find((pt: string) => pt.startsWith('LIMIT:'));
          if (limitPart) {
            const mb = parseInt(limitPart.split(':')[1], 10);
            if (!isNaN(mb) && mb > 0) {
              limitBytesTotal = mb * 1024 * 1024;
            }
          }
        }
        setIsGenerating(true);
        try {
          const now = new Date();
          const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
          const comment = `${ts} | ${String(voucherCount).padStart(4, '0')}`;
          const results = await createVouchersAPI(selectedProfile, parseInt(voucherCount), parseInt(voucherLength), comment, limitBytesTotal);
          showAlert('Generation Complete', `Done! Generated ${results.length} vouchers for "${selectedProfile}".`, 'success');
        } catch (err: any) {
          showAlert('Generation Failed', err.message || 'Could not generate vouchers.', 'error');
        } finally {
          setIsGenerating(false);
        }
      }
    );
  };

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {(isLoading || isValidating) && <LoadingSpinner overlay message="Loading profiles..." />}
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          Generate Vouchers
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
        <div>
          <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Profile
          </label>
          <div style={{ display: 'flex', alignItems: 'center', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--glass-border)', borderRadius: '12px', backgroundColor: 'var(--input-bg)', padding: '0 12px', height: '42px' }}>
            <select
              value={selectedProfile}
              onChange={e => setSelectedProfile(e.target.value)}
              disabled={profiles.length === 0}
              style={{ flex: 1, fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', background: 'none', border: 'none', outline: 'none', cursor: 'pointer' }}
            >
              {profiles.length === 0 ? (
                <option value="">No profiles found</option>
              ) : (
                profiles.map(p => (
                  <option key={p.name} value={p.name} style={{ backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }}>
                    {p.name} {(() => {
                      const comment = (p as any).comment || '';
                      if (comment.includes('LIMIT:')) {
                        const parts = comment.split('|');
                        const limitPart = parts.find((pt: string) => pt.startsWith('LIMIT:'));
                        return limitPart ? `(Limit: ${limitPart.split(':')[1]} MB)` : '(Data-Based)';
                      }
                      return '(Time-Based)';
                    })()}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Quantity & Length side-by-side */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{ flex: 1.2 }}>
            <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Quantity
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
          <div style={{ flex: 1 }}>
            <label className="label" style={{ display: 'block', marginBottom: '6px', fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Length
            </label>
            <div style={{ display: 'flex', alignItems: 'center', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--glass-border)', borderRadius: '12px', backgroundColor: 'var(--input-bg)', padding: '0 12px', height: '42px' }}>
              <select
                value={voucherLength}
                onChange={e => setVoucherLength(e.target.value)}
                style={{ flex: 1, fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', background: 'none', border: 'none', outline: 'none', cursor: 'pointer' }}
              >
                <option value="5" style={{ backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }}>5 digits</option>
                <option value="6" style={{ backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }}>6 digits</option>
                <option value="7" style={{ backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }}>7 digits</option>
                <option value="8" style={{ backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }}>8 digits</option>
              </select>
            </div>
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
            Generate {voucherCount} · {selectedProfile || 'Profile'}
          </>
        )}
      </button>
    </div>
  );
}
