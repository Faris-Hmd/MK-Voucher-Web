"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { fetchIpBindingsAPI, addIpBindingAPI, removeIpBindingAPI, fetchNetworkClientsAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Plus, Trash2, Wifi, Network, Laptop, Check, X, ShieldCheck } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function AccessPointsPage() {
  const { showAlert, showConfirm } = useModal();
  const [bindings, setBindings] = useState<any[]>([]);
  const [networkClients, setNetworkClients] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'configured' | 'scan'>('configured');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Add AP Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [apMac, setApMac] = useState('');
  const [apIp, setApIp] = useState('');
  const [apComment, setApComment] = useState('');
  const [apModel, setApModel] = useState('TP-Link EAP 225');
  const [customModel, setCustomModel] = useState('');

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsLoading(true);
    try {
      const [fetchedBindings, fetchedClients] = await Promise.all([
        fetchIpBindingsAPI().catch(() => []),
        fetchNetworkClientsAPI().catch(() => [])
      ]);

      // Filter only bypassed bindings as APs
      const bypassedBindings = fetchedBindings.filter((b: any) => {
        const comment = b.comment || '';
        return b.type === 'bypassed' && (
          comment.startsWith('AP:') || 
          comment.toLowerCase().includes('ap bypassed') ||
          comment.toLowerCase().includes('tp-link ap') ||
          comment.toLowerCase().includes('ruijie ap') ||
          comment.toLowerCase().includes('grandstream ap')
        );
      });
      setBindings(bypassedBindings);

      // Clients that are NOT already in our bypassed bindings list
      const bypassedMacs = new Set(bypassedBindings.map((b: any) => (b['mac-address'] || '').toLowerCase()));
      const availableClients = fetchedClients.filter((c: any) => {
        const mac = (c.macAddress || c.mac || '').toLowerCase();
        return mac && !bypassedMacs.has(mac);
      });
      setNetworkClients(availableClients);
    } catch (error) {
      console.error("Error loading AP data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleAddAP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apMac.trim()) {
      showAlert('Required Field', 'MAC Address is required', 'error');
      return;
    }

    // MAC regex validation
    const macRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    if (!macRegex.test(apMac.trim())) {
      showAlert('Invalid Format', 'Please enter a valid MAC address (e.g. AA:BB:CC:DD:EE:FF)', 'error');
      return;
    }

    const finalModel = apModel === 'Other / Custom AP' ? customModel.trim() : apModel;
    if (!finalModel) {
      showAlert('Required Field', 'AP Model is required', 'error');
      return;
    }
    const commentValue = `AP: ${finalModel}${apComment.trim() ? ` - ${apComment.trim()}` : ''}`;

    setIsLoading(true);
    try {
      await addIpBindingAPI(apMac.trim(), apIp.trim(), commentValue, 'bypassed');
      showAlert('Access Point Added', 'AP bypassed successfully.', 'success');
      setIsModalOpen(false);
      setApMac('');
      setApIp('');
      setApComment('');
      setApModel('TP-Link EAP 225');
      setCustomModel('');
      loadData(false);
    } catch (error: any) {
      showAlert('Failed to Add', error.message || 'Could not save IP binding.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAP = (ap: any) => {
    const displayName = ap.comment || ap['mac-address'];
    showConfirm(
      'Remove Access Point',
      `Are you sure you want to remove ${displayName}? This will re-enable hotspot portal authentication for this device.`,
      async () => {
        setIsLoading(true);
        try {
          await removeIpBindingAPI(ap['.id']);
          showAlert('Removed', 'Access Point removed successfully.', 'success');
          loadData(false);
        } catch (error: any) {
          showAlert('Failed to Remove', error.message || 'Could not remove binding.', 'error');
          setIsLoading(false);
        }
      }
    );
  };

  const triggerAddFromClient = (client: any) => {
    setApMac(client.mac || client.macAddress || '');
    const clientIp = client.ip || client.ipAddress || '';
    setApIp(clientIp === 'N/A' ? '' : clientIp);
    
    // Attempt to parse vendor or name to choose AP Model
    const nameLower = (client.name || '').toLowerCase();
    let detectedModel = 'TP-Link EAP 225';
    let detectedCustom = '';

    if (nameLower.includes('eap225') || nameLower.includes('eap-225')) {
      detectedModel = 'TP-Link EAP 225';
    } else if (nameLower.includes('eap610') || nameLower.includes('eap-610') || nameLower.includes('610')) {
      detectedModel = 'TP-Link EAP 610';
    } else if (nameLower.includes('cpe510') || nameLower.includes('cpe-510') || nameLower.includes('510')) {
      detectedModel = 'TP-Link CPE 510';
    } else if (nameLower.includes('cpe710') || nameLower.includes('cpe-710') || nameLower.includes('710')) {
      detectedModel = 'TP-Link CPE 710';
    } else if (nameLower.includes('2260')) {
      detectedModel = 'Ruijie RAP2260';
    } else if (nameLower.includes('6262')) {
      detectedModel = 'Ruijie RAP6262';
    } else if (nameLower.includes('ruijie') || nameLower.includes('ruijy')) {
      detectedModel = 'Ruijie AP (Other)';
    } else if (nameLower.includes('grandstream') || nameLower.includes('gwn')) {
      detectedModel = 'Grandstream AP';
    } else if (nameLower.includes('tplink') || nameLower.includes('tp-link')) {
      detectedModel = 'TP-Link AP (Other)';
    } else if (client.name && client.name !== 'DHCP Client' && client.name !== 'Active Client' && client.name !== 'Offline Client') {
      detectedModel = 'Other / Custom AP';
      detectedCustom = client.name;
    } else {
      detectedModel = 'Other / Custom AP';
      detectedCustom = 'Custom AP';
    }

    setApModel(detectedModel);
    setCustomModel(detectedCustom);
    setApComment(client.name || '');
    setIsModalOpen(true);
  };

  const getApBrandBadge = (comment: string, name: string = '') => {
    const text = (comment + ' ' + name).toLowerCase();
    let label = 'Other AP';
    let bgColor = 'rgba(156, 163, 175, 0.15)';
    let color = '#9ca3af';

    if (text.includes('tplink') || text.includes('tp-link') || text.includes('eap') || text.includes('cpe')) {
      label = 'TP-Link';
      bgColor = 'rgba(6, 182, 212, 0.15)';
      color = '#22d3ee';
    } else if (text.includes('ruijie') || text.includes('ruijy') || text.includes('rap')) {
      label = 'Ruijie';
      bgColor = 'rgba(236, 72, 153, 0.15)';
      color = '#f472b6';
    } else if (text.includes('grandstream') || text.includes('gwn')) {
      label = 'Grandstream';
      bgColor = 'rgba(249, 115, 22, 0.15)';
      color = '#fb923c';
    } else if (text.includes('ubiquiti') || text.includes('unifi')) {
      label = 'UniFi';
      bgColor = 'rgba(59, 130, 246, 0.15)';
      color = '#60a5fa';
    } else if (text.includes('mikrotik')) {
      label = 'MikroTik';
      bgColor = 'rgba(168, 85, 247, 0.15)';
      color = '#c084fc';
    }

    return (
      <span style={{ 
        fontSize: '9px', 
        fontWeight: '700', 
        padding: '2px 6px', 
        borderRadius: '4px', 
        backgroundColor: bgColor, 
        color: color 
      }}>
        {label}
      </span>
    );
  };

  const filteredBindings = bindings.filter(item => 
    (item.comment || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item['mac-address'] || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.address || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredClients = networkClients.filter(item => 
    (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.mac || item.macAddress || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.ip || item.ipAddress || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {isLoading && <LoadingSpinner overlay message="Processing access point configurations..." />}
      
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          Access Point Management
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button 
            onClick={() => {
              setApMac('');
              setApIp('');
              setApComment('');
              setApModel('TP-Link EAP 225');
              setCustomModel('');
              setIsModalOpen(true);
            }}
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
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#fff' }}>Add AP</span>
          </button>
          <button onClick={() => loadData(false)} disabled={isLoading} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer' }}>
            <RefreshCcw size={16} color="var(--primary)" />
          </button>
        </div>
      </div>

      {/* Tabs Controller */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <button 
          onClick={() => setActiveTab('configured')}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            backgroundColor: activeTab === 'configured' ? 'rgba(59, 130, 246, 0.15)' : 'var(--card-bg)',
            border: activeTab === 'configured' ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
            color: activeTab === 'configured' ? 'var(--primary)' : 'var(--text-muted)',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Configured APs ({bindings.length})
        </button>
        <button 
          onClick={() => setActiveTab('scan')}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            backgroundColor: activeTab === 'scan' ? 'rgba(59, 130, 246, 0.15)' : 'var(--card-bg)',
            border: activeTab === 'scan' ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
            color: activeTab === 'scan' ? 'var(--primary)' : 'var(--text-muted)',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Scan Clients ({networkClients.length})
        </button>
      </div>

      {/* Search Input */}
      <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--card-bg)', borderRadius: '10px', borderWidth: '1.2px', borderStyle: 'solid', borderColor: 'var(--glass-border)', padding: '0 10px', height: '38px', marginBottom: '16px' }}>
        <Search size={16} color="var(--text-muted)" style={{ marginRight: '6px' }} />
        <input 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={activeTab === 'configured' ? "Search bypassed APs..." : "Search online clients to bypass..."}
          style={{ flex: 1, fontSize: '12px', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none' }}
        />
        {searchQuery.length > 0 && (
          <button onClick={() => setSearchQuery('')} style={{ display: 'flex', background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={16} color="var(--text-muted)" />
          </button>
        )}
      </div>

      {/* Configured APs Tab View */}
      {activeTab === 'configured' && (
        filteredBindings.length === 0 ? (
          <div style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: '40px', marginTop: '40px', display: 'flex', flexDirection: 'column' }}>
            <Wifi size={44} color="var(--text-muted)" style={{ opacity: 0.5 }} />
            <p style={{ marginTop: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13px' }}>
              {searchQuery ? 'No matching Access Points' : 'No bypassed Access Points configured'}
            </p>
            {!searchQuery && (
              <button 
                onClick={() => setIsModalOpen(true)}
                style={{ 
                  marginTop: '12px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(59, 130, 246, 0.15)',
                  border: '1px solid var(--primary)',
                  fontSize: '11px',
                  fontWeight: '700',
                  color: 'var(--primary)',
                  cursor: 'pointer'
                }}
              >
                Configure First AP
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredBindings.map((ap) => (
              <div
                key={ap['.id']}
                className="list-item-card ap-card-grid"
                style={{ cursor: 'pointer' }}
              >
                {/* 1. Icon */}
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', flexShrink: 0 }}>
                  <Wifi size={18} color="var(--primary)" />
                  <div style={{ position: 'absolute', bottom: '-2px', right: '-2px', width: '12px', height: '12px', borderRadius: '6px', backgroundColor: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Check size={8} color="#fff" strokeWidth={3} />
                  </div>
                </div>

                {/* 2. Title & Brand */}
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {(() => {
                        const comment = ap.comment || '';
                        if (comment.startsWith('AP:')) {
                          const apDetails = comment.substring(3).trim();
                          const parts = apDetails.split(' - ');
                          return parts[0] || 'Access Point';
                        }
                        return comment || 'AP Bypassed';
                      })()}
                    </span>
                    {getApBrandBadge(ap.comment || '', ap.comment || '')}
                  </div>
                  {(() => {
                    const comment = ap.comment || '';
                    if (comment.startsWith('AP:')) {
                      const apDetails = comment.substring(3).trim();
                      const parts = apDetails.split(' - ');
                      if (parts[1]) {
                        return <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '2px', fontSize: '10px' }}>{parts[1]}</div>;
                      }
                    }
                    return null;
                  })()}
                </div>

                {/* 3. MAC & IP details */}
                <div className="ap-mac-col" style={{ fontFamily: 'monospace', fontSize: '10px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  <div>MAC: <span style={{ color: 'var(--foreground)' }}>{(ap['mac-address'] || '').toUpperCase()}</span></div>
                  {ap.address && <div>IP: <span style={{ color: 'var(--foreground)' }}>{ap.address}</span></div>}
                </div>

                {/* 4. Action */}
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <button
                    onClick={() => handleDeleteAP(ap)}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.2)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="Remove AP Bypass"
                  >
                    <Trash2 size={14} color="#ef4444" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Network Scan Tab View */}
      {activeTab === 'scan' && (
        filteredClients.length === 0 ? (
          <div style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: '40px', marginTop: '40px', display: 'flex', flexDirection: 'column' }}>
            <Network size={44} color="var(--text-muted)" style={{ opacity: 0.5 }} />
            <p style={{ marginTop: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13px' }}>
              {searchQuery ? 'No matching clients detected' : 'No network clients found to bypass'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredClients.map((client) => (
              <div
                key={client.id}
                className="list-item-card scan-client-card-grid"
                style={{ cursor: 'pointer' }}
              >
                {/* 1. Icon */}
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Laptop size={18} color="var(--text-muted)" />
                </div>

                {/* 2. Client Name & Brand */}
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {client.name || 'DHCP Client'}
                    </span>
                    {getApBrandBadge('', client.name || '')}
                  </div>
                </div>

                {/* 3. Details (MAC/IP) */}
                <div className="scan-client-details-col" style={{ fontFamily: 'monospace', fontSize: '10px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  <div>MAC: <span style={{ color: 'var(--foreground)' }}>{(client.mac || client.macAddress || '').toUpperCase()}</span></div>
                  <div>IP: <span style={{ color: 'var(--foreground)' }}>{client.ip || client.ipAddress || ''}</span></div>
                </div>

                {/* 4. Action Button */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                  <button
                    onClick={() => triggerAddFromClient(client)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(59, 130, 246, 0.15)',
                      border: '1px solid var(--primary)',
                      cursor: 'pointer',
                      fontSize: '11px',
                      fontWeight: '700',
                      color: 'var(--primary)',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Bypass AP
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Add AP Modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999,
          padding: '16px'
        }}>
          <div style={{
            width: '100%',
            maxWidth: '380px',
            backgroundColor: 'var(--background)',
            borderRadius: '16px',
            border: '1px solid var(--glass-border)',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
            overflow: 'hidden'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 20px',
              borderBottom: '1px solid var(--glass-border)',
              backgroundColor: 'var(--card-bg)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={18} color="var(--primary)" />
                <h3 style={{ fontSize: '14px', fontWeight: '800', color: 'var(--foreground)', margin: 0 }}>
                  Bypass Access Point
                </h3>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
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

            <form onSubmit={handleAddAP} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
                  MAC Address *
                </label>
                <input 
                  required
                  value={apMac}
                  onChange={(e) => setApMac(e.target.value)}
                  placeholder="e.g. 00:11:22:33:44:55"
                  style={{
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--card-bg)',
                    border: '1px solid var(--glass-border)',
                    padding: '0 12px',
                    fontSize: '13px',
                    color: 'var(--foreground)',
                    outline: 'none',
                    fontFamily: 'monospace'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  IP Address (Optional)
                </label>
                <input 
                  value={apIp}
                  onChange={(e) => setApIp(e.target.value)}
                  placeholder="e.g. 192.168.88.10"
                  style={{
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--card-bg)',
                    border: '1px solid var(--glass-border)',
                    padding: '0 12px',
                    fontSize: '13px',
                    color: 'var(--foreground)',
                    outline: 'none',
                    fontFamily: 'monospace'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  AP Model *
                </label>
                <select
                  value={apModel}
                  onChange={(e) => setApModel(e.target.value)}
                  style={{
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--card-bg)',
                    border: '1px solid var(--glass-border)',
                    padding: '0 12px',
                    fontSize: '13px',
                    color: 'var(--foreground)',
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="TP-Link EAP 225" style={{ backgroundColor: 'var(--background)' }}>TP-Link EAP 225</option>
                  <option value="TP-Link EAP 610" style={{ backgroundColor: 'var(--background)' }}>TP-Link EAP 610</option>
                  <option value="TP-Link CPE 510" style={{ backgroundColor: 'var(--background)' }}>TP-Link CPE 510</option>
                  <option value="TP-Link CPE 710" style={{ backgroundColor: 'var(--background)' }}>TP-Link CPE 710</option>
                  <option value="TP-Link AP (Other)" style={{ backgroundColor: 'var(--background)' }}>TP-Link AP (Other)</option>
                  <option value="Ruijie RAP2260" style={{ backgroundColor: 'var(--background)' }}>Ruijie RAP2260</option>
                  <option value="Ruijie RAP6262" style={{ backgroundColor: 'var(--background)' }}>Ruijie RAP6262</option>
                  <option value="Ruijie AP (Other)" style={{ backgroundColor: 'var(--background)' }}>Ruijie AP (Other)</option>
                  <option value="Grandstream AP" style={{ backgroundColor: 'var(--background)' }}>Grandstream AP</option>
                  <option value="Other / Custom AP" style={{ backgroundColor: 'var(--background)' }}>Other / Custom AP</option>
                </select>
              </div>

              {apModel === 'Other / Custom AP' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    Custom Model Name *
                  </label>
                  <input 
                    required
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder="e.g. Ruijie RAP2200"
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Location / Note (Optional)
                </label>
                <input 
                  value={apComment}
                  onChange={(e) => setApComment(e.target.value)}
                  placeholder="e.g. 2nd Floor Lobby"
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

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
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
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    height: '38px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'var(--primary)',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  Bypass Device
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
