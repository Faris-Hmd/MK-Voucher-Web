"use client";

import React, { useState, useEffect } from 'react';
import { fetchProfilesAPI, createProfileAPI, deleteProfileAPI, renameProfileAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Server, Plus, X, Timer, Clock, Activity, AlertCircle, Edit2, Trash2, Code, Tag, Download, PlayCircle } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';

type Profile = { '.id': string; name: string };

export default function ProfilesPage() {
  const { showAlert, showConfirm } = useModal();
  const [isCreating, setIsCreating] = useState(false);
  const [showInlineCreate, setShowInlineCreate] = useState(false);
  const [limitType, setLimitType] = useState<'time' | 'data'>('time');
  const [newProfileName, setNewProfileName] = useState('');
  const [days, setDays] = useState('0');
  const [hours, setHours] = useState('1');
  const [minutes, setMinutes] = useState('0');
  const [dataLimit, setDataLimit] = useState('');
  const [printLabel, setPrintLabel] = useState('');

  // Edit Modal State
  const [editModal, setEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrintLabel, setEditPrintLabel] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Script Modal State
  const [scriptModal, setScriptModal] = useState(false);
  const [scriptTarget, setScriptTarget] = useState<any>(null);
  const [routerId, setRouterId] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
    }
  }, []);

  const { data: profilesList, error, mutate, isValidating } = useSWR(
    routerId ? ['profiles', routerId] : null,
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

  const getValidity = () => {
    if (limitType === 'data') return 'unlimited';
    let v = '';
    if (days && days !== '0') v += `${days}d`;
    if (hours && hours !== '0') v += `${hours}h`;
    if (minutes && minutes !== '0') v += `${minutes}m`;
    return v || '1h';
  };

  const handleCreate = async () => {
    if (!newProfileName.trim()) { 
      showAlert('Name Required', 'Profile name is required.', 'warning'); 
      return; 
    }
    
    let limitMB: number | undefined;
    if (limitType === 'data') {
      if (!dataLimit.trim()) {
        showAlert('Limit Required', 'Data limit is required for Data-Based profiles.', 'warning');
        return;
      }
      limitMB = parseInt(dataLimit.trim(), 10);
      if (isNaN(limitMB) || limitMB <= 0) {
        showAlert('Invalid Limit', 'Invalid data limit. Please enter a positive number.', 'warning');
        return;
      }
    }

    setIsCreating(true);
    try {
      const validity = limitType === 'time' ? getValidity() : 'unlimited';
      const isUnlimitedTime = limitType === 'data';
      await createProfileAPI(newProfileName.trim(), validity, limitMB, isUnlimitedTime, printLabel.trim());

      setNewProfileName('');
      setDays('0');
      setHours('1');
      setMinutes('0');
      setDataLimit('');
      setPrintLabel('');
      setShowInlineCreate(false);
      mutate();
      showAlert('Profile Created', 'Profile created successfully.', 'success');
    } catch (err: any) { 
      showAlert('Error Creating Profile', err.message, 'error'); 
    }
    finally { setIsCreating(false); }
  };

  const handleDelete = async (p: Profile) => {
    showConfirm(
      'Delete Profile',
      `Delete "${p.name}"?`,
      async () => {
        try { 
          await deleteProfileAPI(p['.id']); 
          mutate(); 
          showAlert('Deleted', 'Profile deleted successfully.', 'success');
        } catch (err: any) { 
          showAlert('Delete Failed', err.message, 'error'); 
        }
      }
    );
  };

  const handleSaveEdit = async () => {
    if (!editName.trim() || !editTarget) return;
    setIsSaving(true);
    try {
      await renameProfileAPI(editTarget['.id'], editName.trim(), editPrintLabel.trim());
      setEditModal(false);
      mutate();
      showAlert('Profile Updated', 'Profile updated successfully.', 'success');
    } catch (err: any) { 
      showAlert('Update Failed', err.message, 'error'); 
    }
    finally { setIsSaving(false); }
  };

  const handleOpenScript = (p: any) => {
    setScriptTarget(p);
    setScriptModal(true);
  };

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {(isLoading || isValidating) && <LoadingSpinner overlay message="Loading profiles..." />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
          PROFILES ({profiles.length})
        </h2>
        <button onClick={() => mutate()} disabled={isLoading || isValidating} style={{ padding: '4px' }}>
          {(isLoading || isValidating) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
        </button>
      </div>

      {profiles.length === 0 && !isLoading && !showInlineCreate && (
        <div style={{ alignItems: 'center', justifyContent: 'center', padding: '32px', borderRadius: '16px', borderWidth: '1px', borderStyle: 'solid', marginBottom: '8px', backgroundColor: 'var(--card-bg)', borderColor: 'var(--glass-border)', display: 'flex', flexDirection: 'column' }}>
          <Server size={32} color="var(--text-muted)" />
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '8px', margin: 0 }}>No profiles yet.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
        {profiles.map((p) => {
          const comment = (p as any).comment || '';
          const parts = comment.split('|');
          const limitPart = parts.find((pt: string) => pt.startsWith('LIMIT:'));
          const endPart = parts.find((pt: string) => pt.startsWith('END_BY_USAGE:'));
          const labelPart = parts.find((pt: string) => pt.startsWith('PRINT_LABEL:'));

          const limitText = limitPart ? `${limitPart.split(':')[1]} MB` : '';
          const labelText = labelPart ? labelPart.split(':')[1] : '';
          const isDataBased = !!limitText;

          return (
            <div key={p['.id']} className="list-item-card" style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', alignItems: 'center', justifyContent: 'center', marginRight: '12px', backgroundColor: 'var(--secondary)', display: 'flex', flexShrink: 0 }}>
                {isDataBased ? <Server size={18} color="var(--primary)" /> : <Clock size={18} color="var(--primary)" />}
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <span style={{ color: 'var(--foreground)', fontSize: '14px', fontWeight: '600' }}>{p.name}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  {labelText && (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                      <Tag size={9} color="var(--text-muted)" style={{ marginRight: '3px' }} />
                      <span style={{ color: 'var(--text-muted)', fontSize: '9px', fontWeight: '600' }}>{labelText}</span>
                    </div>
                  )}

                  {limitText ? (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(34,197,94,0.06)', borderColor: 'rgba(34,197,94,0.12)' }}>
                      <Download size={9} color="#22c55e" style={{ marginRight: '3px' }} />
                      <span style={{ color: '#22c55e', fontSize: '9px', fontWeight: '600' }}>{limitText}</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                      <Clock size={9} color="var(--text-muted)" style={{ marginRight: '3px' }} />
                      <span style={{ color: 'var(--text-muted)', fontSize: '9px', fontWeight: '600' }}>Time Uptime</span>
                    </div>
                  )}

                  {endPart && (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(245,158,11,0.06)', borderColor: 'rgba(245,158,11,0.12)' }}>
                      <PlayCircle size={9} color="#f59e0b" style={{ marginRight: '3px' }} />
                      <span style={{ color: '#f59e0b', fontSize: '9px', fontWeight: '600' }}>Usage Stop</span>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button onClick={() => handleOpenScript(p)} style={{ width: '30px', height: '30px', borderRadius: '8px', borderWidth: '1px', borderStyle: 'solid', alignItems: 'center', justifyContent: 'center', display: 'flex', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                  <Code size={13} color="var(--primary)" />
                </button>
                <button onClick={() => {
                  setEditTarget(p);
                  setEditName(p.name);
                  const comment = (p as any).comment || '';
                  const parts = comment.split('|');
                  const labelPart = parts.find((pt: string) => pt.startsWith('PRINT_LABEL:'));
                  const currentPrintLabel = labelPart ? labelPart.split(':')[1] : '';
                  setEditPrintLabel(currentPrintLabel);
                  setEditModal(true);
                }} style={{ width: '30px', height: '30px', borderRadius: '8px', borderWidth: '1px', borderStyle: 'solid', alignItems: 'center', justifyContent: 'center', display: 'flex', backgroundColor: 'var(--secondary)', borderColor: 'var(--glass-border)' }}>
                  <Edit2 size={13} color="var(--primary)" />
                </button>
                <button onClick={() => handleDelete(p)} style={{ width: '30px', height: '30px', borderRadius: '8px', borderWidth: '1px', borderStyle: 'solid', alignItems: 'center', justifyContent: 'center', display: 'flex', backgroundColor: 'rgba(239,68,68,0.06)', borderColor: 'rgba(239,68,68,0.12)' }}>
                  <Trash2 size={13} color="#ef4444" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showInlineCreate ? (
        <div style={{ borderRadius: '16px', borderWidth: '1.5px', borderStyle: 'solid', padding: '14px', marginTop: '8px', backgroundColor: 'var(--card-bg)', borderColor: 'var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>New Voucher Profile</span>
            <button onClick={() => setShowInlineCreate(false)} style={{ padding: '2px' }}>
              <X size={18} color="var(--text-muted)" />
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
            <button
              onClick={() => setLimitType('time')}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px 0', borderRadius: '8px', borderWidth: '1.5px', borderStyle: 'solid', backgroundColor: limitType === 'time' ? 'rgba(59, 130, 246, 0.08)' : 'var(--secondary)', borderColor: limitType === 'time' ? 'var(--primary)' : 'var(--glass-border)' }}
            >
              <Clock size={14} color={limitType === 'time' ? 'var(--primary)' : 'var(--text-muted)'} />
              <span style={{ fontSize: '12px', fontWeight: '600', color: limitType === 'time' ? 'var(--primary)' : 'var(--text-muted)' }}>Time-Based</span>
            </button>
            <button
              onClick={() => setLimitType('data')}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px 0', borderRadius: '8px', borderWidth: '1.5px', borderStyle: 'solid', backgroundColor: limitType === 'data' ? 'rgba(59, 130, 246, 0.08)' : 'var(--secondary)', borderColor: limitType === 'data' ? 'var(--primary)' : 'var(--glass-border)' }}
            >
              <Server size={14} color={limitType === 'data' ? 'var(--primary)' : 'var(--text-muted)'} />
              <span style={{ fontSize: '12px', fontWeight: '600', color: limitType === 'data' ? 'var(--primary)' : 'var(--text-muted)' }}>Data-Based</span>
            </button>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label className="label">Profile Name</label>
            <input className="input-field" placeholder="e.g. 2 Hours" value={newProfileName} onChange={e => setNewProfileName(e.target.value)} />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label className="label">Print Label (printed on voucher)</label>
            <input className="input-field" placeholder="e.g. 2 Hours Voucher" value={printLabel} onChange={e => setPrintLabel(e.target.value)} />
          </div>

          {limitType === 'time' ? (
            <div style={{ marginBottom: '16px' }}>
              <label className="label">Validity Duration</label>
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  <select className="input-field" value={days} onChange={e => setDays(e.target.value)} style={{ padding: '8px', height: '40px' }}>
                    {['0', '1', '7', '30', '45', '60', '90'].map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>Days</span>
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  <select className="input-field" value={hours} onChange={e => setHours(e.target.value)} style={{ padding: '8px', height: '40px' }}>
                    {Array.from({ length: 25 }, (_, i) => String(i)).map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                  <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>Hours</span>
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  <select className="input-field" value={minutes} onChange={e => setMinutes(e.target.value)} style={{ padding: '8px', height: '40px' }}>
                    {['0', '10', '20', '30', '40', '50'].map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '500' }}>Minutes</span>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ marginBottom: '16px' }}>
              <label className="label">Data Limit (MB)</label>
              <input className="input-field" type="number" placeholder="e.g. 1024" value={dataLimit} onChange={e => setDataLimit(e.target.value)} />
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowInlineCreate(false)}>Cancel</button>
            <button className="btn-primary" style={{ flex: 1 }} onClick={handleCreate} disabled={isCreating}>
              {isCreating ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: '#fff transparent transparent transparent' }} /> : 'Save Profile'}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowInlineCreate(true)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '12px 0', borderRadius: '14px', borderWidth: '1.5px', borderStyle: 'dashed', borderColor: 'var(--glass-border)', backgroundColor: 'rgba(36, 36, 36, 0.4)', marginTop: '8px', width: '100%' }}
        >
          <Plus size={16} color="var(--primary)" />
          <span style={{ color: 'var(--primary)', fontSize: '13px', fontWeight: '600' }}>Create Profile</span>
        </button>
      )}

      {editModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px', zIndex: 1000 }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: '360px' }}>
            <h3 style={{ color: 'var(--foreground)', fontSize: '15px', fontWeight: '700', margin: '0 0 14px 0' }}>Edit Profile</h3>
            <div style={{ marginBottom: '12px' }}>
              <label className="label">Profile Name</label>
              <input className="input-field" value={editName} onChange={e => setEditName(e.target.value)} autoFocus />
            </div>
            <div style={{ marginBottom: '16px' }}>
              <label className="label">Print Label (printed on voucher)</label>
              <input className="input-field" placeholder="e.g. 2 Hours Voucher" value={editPrintLabel} onChange={e => setEditPrintLabel(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setEditModal(false)}>Cancel</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={handleSaveEdit} disabled={isSaving}>
                {isSaving ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: '#fff transparent transparent transparent' }} /> : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {scriptModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px', zIndex: 1000 }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: '360px', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ color: 'var(--foreground)', fontSize: '15px', fontWeight: '700', margin: 0 }}>MikroTik Script</h3>
              <button onClick={() => setScriptModal(false)}><X size={20} color="var(--text-muted)" /></button>
            </div>
            <div style={{ backgroundColor: 'var(--input-bg)', borderRadius: '10px', padding: '10px', marginBottom: '14px', overflowY: 'auto', flex: 1 }}>
              <pre style={{ color: 'var(--foreground)', fontFamily: 'monospace', fontSize: '11px', lineHeight: '16px', whiteSpace: 'pre-wrap', margin: 0 }}>
                {scriptTarget && (() => {
                  const comment = scriptTarget.comment || '';
                  const isData = comment.includes('LIMIT:');
                  if (isData) {
                    return '# Voucher only ends by usage. No wall-clock timeout script generated.';
                  } else {
                    return '# The MikroTik script for this profile is generated securely on the VPS backend when the profile is created.';
                  }
                })()}
              </pre>
            </div>
            <button className="btn-primary" onClick={() => setScriptModal(false)}>Got it</button>
          </div>
        </div>
      )}
    </div>
  );
}
