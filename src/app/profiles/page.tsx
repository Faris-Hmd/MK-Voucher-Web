"use client";

import React, { useState, useEffect } from 'react';
import { fetchProfilesAPI, createProfileAPI, deleteProfileAPI, renameProfileAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Server, Plus, X, Timer, Clock, Activity, AlertCircle, Edit2, Trash2, Code, Tag, Download, PlayCircle, ChevronDown } from 'lucide-react';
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
  const [isDaysDropdownOpen, setIsDaysDropdownOpen] = useState(false);
  const [isHoursDropdownOpen, setIsHoursDropdownOpen] = useState(false);
  const [isMinutesDropdownOpen, setIsMinutesDropdownOpen] = useState(false);
  const [dataLimit, setDataLimit] = useState('');
  const [printLabel, setPrintLabel] = useState('');

  const [revenue, setRevenue] = useState('');

  // Edit Modal State
  const [editModal, setEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrintLabel, setEditPrintLabel] = useState('');
  const [editRevenue, setEditRevenue] = useState('');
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
      await createProfileAPI(newProfileName.trim(), validity, limitMB, isUnlimitedTime, printLabel.trim(), revenue.trim());

      setNewProfileName('');
      setDays('0');
      setHours('1');
      setMinutes('0');
      setDataLimit('');
      setPrintLabel('');
      setRevenue('');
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
      await renameProfileAPI(editTarget['.id'], editName.trim(), editPrintLabel.trim(), editRevenue.trim());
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={() => setShowInlineCreate(true)}
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '4px',
              padding: '6px 12px', 
              borderRadius: '8px', 
              backgroundColor: 'var(--primary)',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            <Plus size={14} color="#fff" />
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#fff' }}>Add Profile</span>
          </button>
          <button onClick={() => mutate()} disabled={isLoading || isValidating} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
            {(isLoading || isValidating) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
          </button>
        </div>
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
          const revenuePart = parts.find((pt: string) => pt.startsWith('REVENUE:'));

          const limitText = (p as any).limitMB ? `${(p as any).limitMB} MB` : (limitPart ? `${limitPart.split(':')[1]} MB` : '');
          const labelText = (p as any).printLabel || (labelPart ? labelPart.split(':')[1] : '');
          const revenueText = (p as any).revenue || (revenuePart ? revenuePart.split(':')[1] : '');
          const isDataBased = !!limitText;

          // Parse validity from server field, or fallback to on-login script/session-timeout
          let validityText = (p as any).validity || '';
          if (!validityText) {
            const onLogin = (p as any)['on-login'] || '';
            if (onLogin) {
              const addDaysMatch = onLogin.match(/:local addDays (\d+);/);
              const addHoursMatch = onLogin.match(/:local addHours ([\d:]+);/);
              if (addDaysMatch && addHoursMatch) {
                const daysVal = parseInt(addDaysMatch[1], 10);
                const timeParts = addHoursMatch[1].split(':');
                const hoursVal = parseInt(timeParts[0], 10);
                const minsVal = parseInt(timeParts[1], 10);
                
                const vParts = [];
                if (daysVal > 0) vParts.push(`${daysVal}d`);
                if (hoursVal > 0) vParts.push(`${hoursVal}h`);
                if (minsVal > 0) vParts.push(`${minsVal}m`);
                validityText = vParts.join(' ');
              }
            }
            if (!validityText && (p as any)['session-timeout']) {
              validityText = (p as any)['session-timeout'];
            }
          }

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

                  {revenueText && (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(34,197,94,0.06)', borderColor: 'rgba(34,197,94,0.12)' }}>
                      <span style={{ color: '#22c55e', fontSize: '9px', fontWeight: '800', marginRight: '3px' }}>$</span>
                      <span style={{ color: '#22c55e', fontSize: '9px', fontWeight: '600' }}>{revenueText} Revenue</span>
                    </div>
                  )}

                  {limitText ? (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(34,197,94,0.06)', borderColor: 'rgba(34,197,94,0.12)' }}>
                      <Download size={9} color="#22c55e" style={{ marginRight: '3px' }} />
                      <span style={{ color: '#22c55e', fontSize: '9px', fontWeight: '600' }}>{limitText} Limit</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '2px 6px', borderRadius: '5px', borderWidth: '1px', borderStyle: 'solid', backgroundColor: 'rgba(59,130,246,0.06)', borderColor: 'rgba(59,130,246,0.12)' }}>
                      <Clock size={9} color="var(--primary)" style={{ marginRight: '3px' }} />
                      <span style={{ color: 'var(--primary)', fontSize: '9px', fontWeight: '600' }}>{validityText || 'No Limit'} Validity</span>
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
                  const revenuePart = parts.find((pt: string) => pt.startsWith('REVENUE:'));
                  const currentRevenue = revenuePart ? revenuePart.split(':')[1] : '';
                  setEditPrintLabel(currentPrintLabel);
                  setEditRevenue(currentRevenue);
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

      {showInlineCreate && (
        <div style={{ 
          position: 'fixed', 
          top: 0, 
          left: 0, 
          right: 0, 
          bottom: 0, 
          backgroundColor: 'rgba(0, 0, 0, 0.65)', 
          backdropFilter: 'blur(8px)',
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          padding: '16px', 
          zIndex: 1000 
        }}>
          <div style={{ 
            width: '100%', 
            maxWidth: '380px', 
            backgroundColor: 'var(--background)',
            borderRadius: '16px',
            border: '1px solid var(--glass-border)',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
            overflow: 'visible'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 20px',
              borderBottom: '1px solid var(--glass-border)',
              backgroundColor: 'var(--card-bg)',
              borderTopLeftRadius: '15px',
              borderTopRightRadius: '15px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Server size={18} color="var(--primary)" />
                <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--foreground)', margin: 0 }}>
                  Create Voucher Profile
                </h3>
              </div>
              <button 
                onClick={() => setShowInlineCreate(false)}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  cursor: 'pointer',
                  display: 'flex',
                  padding: '4px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--secondary)'
                }}
              >
                <X size={14} color="var(--text-muted)" />
              </button>
            </div>

            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setLimitType('time')}
                  style={{ 
                    flex: 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '6px', 
                    padding: '8px 0', 
                    borderRadius: '8px', 
                    border: '1px solid var(--glass-border)', 
                    backgroundColor: limitType === 'time' ? 'rgba(59, 130, 246, 0.08)' : 'var(--secondary)', 
                    borderColor: limitType === 'time' ? 'var(--primary)' : 'var(--glass-border)',
                    cursor: 'pointer'
                  }}
                >
                  <Clock size={14} color={limitType === 'time' ? 'var(--primary)' : 'var(--text-muted)'} />
                  <span style={{ fontSize: '12px', fontWeight: '700', color: limitType === 'time' ? 'var(--primary)' : 'var(--text-muted)' }}>Time-Based</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLimitType('data')}
                  style={{ 
                    flex: 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '6px', 
                    padding: '8px 0', 
                    borderRadius: '8px', 
                    border: '1px solid var(--glass-border)', 
                    backgroundColor: limitType === 'data' ? 'rgba(59, 130, 246, 0.08)' : 'var(--secondary)', 
                    borderColor: limitType === 'data' ? 'var(--primary)' : 'var(--glass-border)',
                    cursor: 'pointer'
                  }}
                >
                  <Server size={14} color={limitType === 'data' ? 'var(--primary)' : 'var(--text-muted)'} />
                  <span style={{ fontSize: '12px', fontWeight: '700', color: limitType === 'data' ? 'var(--primary)' : 'var(--text-muted)' }}>Data-Based</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>Profile Name</label>
                <input 
                  placeholder="e.g. 2 Hours" 
                  value={newProfileName} 
                  onChange={e => setNewProfileName(e.target.value)} 
                  style={{
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--card-bg)',
                    border: '1px solid var(--glass-border)',
                    padding: '0 12px',
                    fontSize: '13px',
                    color: 'var(--foreground)',
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>Print Label (printed on voucher)</label>
                <input 
                  placeholder="e.g. 2 Hours Voucher" 
                  value={printLabel} 
                  onChange={e => setPrintLabel(e.target.value)} 
                  style={{
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--card-bg)',
                    border: '1px solid var(--glass-border)',
                    padding: '0 12px',
                    fontSize: '13px',
                    color: 'var(--foreground)',
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>Revenue / Price</label>
                <input 
                  type="number"
                  placeholder="e.g. 10" 
                  value={revenue} 
                  onChange={e => setRevenue(e.target.value)} 
                  style={{
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--card-bg)',
                    border: '1px solid var(--glass-border)',
                    padding: '0 12px',
                    fontSize: '13px',
                    color: 'var(--foreground)',
                    outline: 'none'
                  }}
                />
              </div>

              {limitType === 'time' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>Validity Duration</label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    {/* Days Custom Dropdown */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <div style={{ position: 'relative', width: '100%' }}>
                        <button
                          type="button"
                          className={`custom-select-trigger ${isDaysDropdownOpen ? 'open' : ''}`}
                          onClick={() => {
                            setIsDaysDropdownOpen(!isDaysDropdownOpen);
                            setIsHoursDropdownOpen(false);
                            setIsMinutesDropdownOpen(false);
                          }}
                          style={{
                            width: '100%',
                            height: '38px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--card-bg)',
                            border: '1px solid var(--glass-border)',
                            padding: '0 10px',
                            fontSize: '13px',
                            color: 'var(--foreground)',
                            outline: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span style={{ fontWeight: '600' }}>{days}</span>
                          <ChevronDown size={14} style={{ transform: isDaysDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', color: 'var(--text-muted)' }} />
                        </button>

                        {isDaysDropdownOpen && (
                          <>
                            <div
                              style={{ position: 'fixed', inset: 0, zIndex: 1100 }}
                              onClick={() => setIsDaysDropdownOpen(false)}
                            />
                            <div
                              className="custom-select-options"
                              style={{
                                zIndex: 1200,
                                maxHeight: '150px'
                              }}
                            >
                              {['0', '1', '7', '30', '45', '60', '90'].map(d => {
                                const isSelected = d === days;
                                return (
                                  <button
                                    key={d}
                                    type="button"
                                    className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                                    onClick={() => {
                                      setDays(d);
                                      setIsDaysDropdownOpen(false);
                                    }}
                                    style={{
                                      width: '100%',
                                      display: 'flex',
                                      justifyContent: 'center',
                                      padding: '8px 10px',
                                      border: 'none',
                                      background: 'none',
                                      cursor: 'pointer',
                                      fontSize: '13px',
                                      fontWeight: '600'
                                    }}
                                  >
                                    {d}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontSize: '10px', fontWeight: '600' }}>Days</span>
                    </div>

                    {/* Hours Custom Dropdown */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <div style={{ position: 'relative', width: '100%' }}>
                        <button
                          type="button"
                          className={`custom-select-trigger ${isHoursDropdownOpen ? 'open' : ''}`}
                          onClick={() => {
                            setIsHoursDropdownOpen(!isHoursDropdownOpen);
                            setIsDaysDropdownOpen(false);
                            setIsMinutesDropdownOpen(false);
                          }}
                          style={{
                            width: '100%',
                            height: '38px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--card-bg)',
                            border: '1px solid var(--glass-border)',
                            padding: '0 10px',
                            fontSize: '13px',
                            color: 'var(--foreground)',
                            outline: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span style={{ fontWeight: '600' }}>{hours}</span>
                          <ChevronDown size={14} style={{ transform: isHoursDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', color: 'var(--text-muted)' }} />
                        </button>

                        {isHoursDropdownOpen && (
                          <>
                            <div
                              style={{ position: 'fixed', inset: 0, zIndex: 1100 }}
                              onClick={() => setIsHoursDropdownOpen(false)}
                            />
                            <div
                              className="custom-select-options"
                              style={{
                                zIndex: 1200,
                                maxHeight: '150px'
                              }}
                            >
                              {Array.from({ length: 25 }, (_, i) => String(i)).map(h => {
                                const isSelected = h === hours;
                                return (
                                  <button
                                    key={h}
                                    type="button"
                                    className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                                    onClick={() => {
                                      setHours(h);
                                      setIsHoursDropdownOpen(false);
                                    }}
                                    style={{
                                      width: '100%',
                                      display: 'flex',
                                      justifyContent: 'center',
                                      padding: '8px 10px',
                                      border: 'none',
                                      background: 'none',
                                      cursor: 'pointer',
                                      fontSize: '13px',
                                      fontWeight: '600'
                                    }}
                                  >
                                    {h}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontSize: '10px', fontWeight: '600' }}>Hours</span>
                    </div>

                    {/* Minutes Custom Dropdown */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <div style={{ position: 'relative', width: '100%' }}>
                        <button
                          type="button"
                          className={`custom-select-trigger ${isMinutesDropdownOpen ? 'open' : ''}`}
                          onClick={() => {
                            setIsMinutesDropdownOpen(!isMinutesDropdownOpen);
                            setIsDaysDropdownOpen(false);
                            setIsHoursDropdownOpen(false);
                          }}
                          style={{
                            width: '100%',
                            height: '38px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--card-bg)',
                            border: '1px solid var(--glass-border)',
                            padding: '0 10px',
                            fontSize: '13px',
                            color: 'var(--foreground)',
                            outline: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span style={{ fontWeight: '600' }}>{minutes}</span>
                          <ChevronDown size={14} style={{ transform: isMinutesDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', color: 'var(--text-muted)' }} />
                        </button>

                        {isMinutesDropdownOpen && (
                          <>
                            <div
                              style={{ position: 'fixed', inset: 0, zIndex: 1100 }}
                              onClick={() => setIsMinutesDropdownOpen(false)}
                            />
                            <div
                              className="custom-select-options"
                              style={{
                                zIndex: 1200,
                                maxHeight: '150px'
                              }}
                            >
                              {['0', '10', '20', '30', '40', '50'].map(m => {
                                const isSelected = m === minutes;
                                return (
                                  <button
                                    key={m}
                                    type="button"
                                    className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                                    onClick={() => {
                                      setMinutes(m);
                                      setIsMinutesDropdownOpen(false);
                                    }}
                                    style={{
                                      width: '100%',
                                      display: 'flex',
                                      justifyContent: 'center',
                                      padding: '8px 10px',
                                      border: 'none',
                                      background: 'none',
                                      cursor: 'pointer',
                                      fontSize: '13px',
                                      fontWeight: '600'
                                    }}
                                  >
                                    {m}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontSize: '10px', fontWeight: '600' }}>Minutes</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>Data Limit (MB)</label>
                  <input 
                    type="number" 
                    placeholder="e.g. 1024" 
                    value={dataLimit} 
                    onChange={e => setDataLimit(e.target.value)} 
                    style={{
                      height: '38px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--card-bg)',
                      border: '1px solid var(--glass-border)',
                      padding: '0 12px',
                      fontSize: '13px',
                      color: 'var(--foreground)',
                      outline: 'none'
                    }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button 
                  type="button"
                  style={{
                    flex: 1,
                    height: '38px',
                    borderRadius: '8px',
                    border: '1px solid var(--glass-border)',
                    backgroundColor: 'var(--card-bg)',
                    color: 'var(--foreground)',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }} 
                  onClick={() => setShowInlineCreate(false)}
                >
                  Cancel
                </button>
                <button 
                  type="button"
                  style={{
                    flex: 1,
                    height: '38px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'var(--primary)',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }} 
                  onClick={handleCreate} 
                  disabled={isCreating}
                >
                  {isCreating ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: '#fff transparent transparent transparent' }} /> : 'Save Profile'}
                </button>
              </div>
            </div>
          </div>
        </div>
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
            <div style={{ marginBottom: '16px' }}>
              <label className="label">Revenue / Price</label>
              <input type="number" className="input-field" placeholder="e.g. 10" value={editRevenue} onChange={e => setEditRevenue(e.target.value)} />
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
