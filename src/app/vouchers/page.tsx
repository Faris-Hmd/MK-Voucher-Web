"use client";

import React, { useState, useEffect } from 'react';
import { fetchProfilesAPI, createVouchersAPI } from '@/api';
import { useModal } from '@/context/ModalContext';

import { RefreshCcw, AlertCircle, Server, Clock, CheckCircle, Circle, Ticket, Key } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';

type Profile = { '.id': string; name: string };

export default function VouchersPage() {
  const { showAlert } = useModal();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<string>('');
  const [voucherCount, setVoucherCount] = useState('50');
  const [voucherLength, setVoucherLength] = useState('6');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => { loadProfiles(); }, []);

  const loadProfiles = async () => {
    setIsLoading(true);
    try {
      const p = await fetchProfilesAPI();
      console.log("Profiles:", p);
      setProfiles(p);
      if (p.length > 0 && !selectedProfile) setSelectedProfile(p[0].name);
    } catch { }
    finally { setIsLoading(false); }
  };

  const handleGenerate = async () => {
    if (!selectedProfile) {
      showAlert('Selection Required', 'Select a profile first.', 'warning');
      return;
    }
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
  };

  const noProfiles = profiles.length === 0 && !isLoading;

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {isLoading && <LoadingSpinner overlay message="Loading profiles..." />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          Select Profile
        </h2>
        <button onClick={loadProfiles} disabled={isLoading} style={{ padding: '4px' }}>
          {isLoading ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
        </button>
      </div>

      {noProfiles ? (
        <div className="glass-card" style={{ padding: '30px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <AlertCircle size={32} color="var(--text-muted)" style={{ marginBottom: '8px' }} />
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>No profiles found. Add one in the Profiles tab first.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
          {profiles.map((prof) => {
            const isSelected = selectedProfile === prof.name;
            const comment = (prof as any).comment || '';
            const isDataBased = comment.includes('LIMIT:');
            let limitSub = 'Time-Based';
            if (isDataBased) {
              const parts = comment.split('|');
              const limitPart = parts.find((pt: string) => pt.startsWith('LIMIT:'));
              if (limitPart) {
                limitSub = `Limit: ${limitPart.split(':')[1]} MB`;
              } else {
                limitSub = 'Data-Based';
              }
            }

            return (
              <div
                key={prof['.id'] || prof.name}
                onClick={() => setSelectedProfile(prof.name)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px',
                  borderRadius: '14px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.04)' : 'var(--card-bg)',
                  borderColor: isSelected ? 'var(--primary)' : 'var(--glass-border)',
                  cursor: 'pointer'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '34px', height: '34px', borderRadius: '8px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {isDataBased ? <Server size={16} color={isSelected ? 'var(--primary)' : 'var(--text-muted)'} /> : <Clock size={16} color={isSelected ? 'var(--primary)' : 'var(--text-muted)'} />}
                  </div>
                  <div>
                    <div style={{ color: 'var(--foreground)', fontSize: '14px', fontWeight: '600' }}>{prof.name}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '11px', marginTop: '2px' }}>{limitSub}</div>
                  </div>
                </div>
                {isSelected ? <CheckCircle size={20} color="var(--primary)" /> : <Circle size={20} color="var(--glass-border)" />}
              </div>
            );
          })}
        </div>
      )}

      <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', marginTop: '20px' }}>
        Voucher Details
      </h2>

      <div className="glass-card" style={{ padding: '14px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{ flex: 1.2 }}>
            <label className="label">Quantity</label>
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
            <label className="label">Length</label>
            <div style={{ display: 'flex', alignItems: 'center', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--glass-border)', borderRadius: '12px', backgroundColor: 'var(--input-bg)', padding: '0 12px', height: '42px' }}>
              <select
                value={voucherLength}
                onChange={e => setVoucherLength(e.target.value)}
                style={{ flex: 1, fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', background: 'none', border: 'none', outline: 'none', appearance: 'none' }}
              >
                <option value="5">5 digits</option>
                <option value="6">6 digits</option>
                <option value="7">7 digits</option>
                <option value="8">8 digits</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <button
        className="btn-primary"
        onClick={handleGenerate}
        disabled={!selectedProfile || isGenerating}
        style={{ width: '100%', opacity: (!selectedProfile || isGenerating) ? 0.5 : 1, display: 'flex', gap: '8px' }}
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
