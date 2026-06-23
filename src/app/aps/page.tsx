"use client";

import React, { useState, useEffect } from 'react';
import { fetchIpBindingsAPI, addIpBindingAPI, removeIpBindingAPI, fetchNetworkClientsAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Plus, Trash2, Wifi, Network, Laptop, Check, X, ShieldCheck, Info, Lock, Unlock, Link } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';

export default function AccessPointsPage() {
  const { showAlert, showConfirm } = useModal();
  const [activeTab, setActiveTab] = useState<'configured' | 'scan' | 'bindings'>('configured');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAp, setSelectedAp] = useState<any | null>(null);
  const [apMac, setApMac] = useState('');
  const [apIp, setApIp] = useState('');
  const [apComment, setApComment] = useState('');
  const [apModel, setApModel] = useState('TP-Link EAP 225');
  const [customModel, setCustomModel] = useState('');
  const [convertingBindingId, setConvertingBindingId] = useState<string | null>(null);
  const [routerId, setRouterId] = useState<string>('');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
      const checkMobile = () => setIsMobile(window.innerWidth <= 480);
      checkMobile();
      window.addEventListener('resize', checkMobile);
      return () => window.removeEventListener('resize', checkMobile);
    }
  }, []);

  const closeAddModal = () => {
    setIsModalOpen(false);
    setApMac('');
    setApIp('');
    setApComment('');
    setApModel('TP-Link EAP 225');
    setCustomModel('');
    setConvertingBindingId(null);
  };

  const { data: apsData, error, mutate, isValidating } = useSWR(
    routerId ? ['aps', routerId] : null,
    async () => {
      const [fetchedBindings, fetchedClients] = await Promise.all([
        fetchIpBindingsAPI().catch(() => []),
        fetchNetworkClientsAPI().catch(() => [])
      ]);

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

      const onlineMacs = new Set(
        fetchedClients
          .filter((c: any) => c.isOnline)
          .map((c: any) => (c.macAddress || c.mac || '').toLowerCase())
      );

      const bindingsWithStatus = bypassedBindings.map((b: any) => {
        const mac = (b['mac-address'] || '').toLowerCase();
        return {
          ...b,
          isOnline: onlineMacs.has(mac)
        };
      });

      const allBindingsWithStatus = fetchedBindings.map((b: any) => {
        const mac = (b['mac-address'] || '').toLowerCase();
        return {
          ...b,
          isOnline: onlineMacs.has(mac)
        };
      });

      const bypassedMacs = new Set(bypassedBindings.map((b: any) => (b['mac-address'] || '').toLowerCase()));
      const availableClients = fetchedClients.filter((c: any) => {
        const mac = (c.macAddress || c.mac || '').toLowerCase();
        return mac && !bypassedMacs.has(mac);
      });

      return {
        bindings: bindingsWithStatus,
        allBindings: allBindingsWithStatus,
        networkClients: availableClients
      };
    },
    {
      revalidateOnFocus: true,
      revalidateIfStale: true,
      dedupingInterval: 15000
    }
  );

  const bindings = apsData?.bindings || [];
  const allBindings = apsData?.allBindings || [];
  const networkClients = apsData?.networkClients || [];
  const isLoading = !apsData && !error;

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

    setActionLoading(true);
    try {
      if (convertingBindingId) {
        await removeIpBindingAPI(convertingBindingId);
      }
      await addIpBindingAPI(apMac.trim(), apIp.trim(), commentValue, 'bypassed');
      showAlert('Access Point Added', 'AP bypassed successfully.', 'success');
      setIsModalOpen(false);
      setApMac('');
      setApIp('');
      setApComment('');
      setApModel('TP-Link EAP 225');
      setCustomModel('');
      setConvertingBindingId(null);
      mutate();
    } catch (error: any) {
      showAlert('Failed to Add', error.message || 'Could not save IP binding.', 'error');
    } finally {
      setActionLoading(false);
    }
  };
 
  const handleDeleteAP = (ap: any) => {
    const displayName = ap.comment || ap['mac-address'];
    const isAP = ap.comment && (ap.comment.startsWith('AP:') || ap.comment.toLowerCase().includes('ap bypassed'));
    showConfirm(
      isAP ? 'Remove Access Point' : 'Remove IP Binding',
      `Are you sure you want to remove ${displayName}? This will delete the IP binding.`,
      async () => {
        setActionLoading(true);
        try {
          await removeIpBindingAPI(ap['.id']);
          showAlert('Removed', 'IP Binding removed successfully.', 'success');
          mutate();
        } catch (error: any) {
          showAlert('Failed to Remove', error.message || 'Could not remove binding.', 'error');
          setActionLoading(false);
        }
      }
    );
  };

  const triggerAddFromClient = (client: any) => {
    setConvertingBindingId(null);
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
    } else if (nameLower.includes('unifi') || nameLower.includes('ubiquiti') || nameLower.includes('uap')) {
      detectedModel = 'UniFi AP';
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
    let label = '';
    let bgColor = '';
    let color = '';

    if (text.includes('tplink') || text.includes('tp-link') || text.includes('eap') || text.includes('cpe')) {
      label = 'TP-Link';
      bgColor = 'rgba(34, 197, 94, 0.15)';
      color = '#4ade80';
    } else if (text.includes('ruijie') || text.includes('ruijy') || text.includes('rap')) {
      label = 'Ruijie';
      bgColor = 'rgba(59, 130, 246, 0.15)';
      color = '#60a5fa';
    } else if (text.includes('grandstream') || text.includes('gwn')) {
      label = 'Grandstream';
      bgColor = 'rgba(249, 115, 22, 0.15)';
      color = '#fb923c';
    } else if (text.includes('ubiquiti') || text.includes('unifi')) {
      label = 'UniFi';
      bgColor = 'rgba(99, 102, 241, 0.15)';
      color = '#818cf8';
    } else if (text.includes('mikrotik')) {
      label = 'MikroTik';
      bgColor = 'rgba(168, 85, 247, 0.15)';
      color = '#c084fc';
    } else {
      return null;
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

  const filteredAllBindings = allBindings.filter(item => 
    (item.comment || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item['mac-address'] || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.address || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.type || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredClients = networkClients.filter((item: any) => 
    (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.mac || item.macAddress || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.ip || item.ipAddress || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {(isLoading || isValidating || actionLoading) && <LoadingSpinner overlay message="Processing device configurations..." />}
      
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          Device Management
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
          <button onClick={() => mutate()} disabled={isLoading || isValidating || actionLoading} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer' }}>
            {(isLoading || isValidating || actionLoading) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
          </button>
        </div>
      </div>

      {/* Tabs Controller */}
      <div className="device-tabs-container">
        <button 
          onClick={() => setActiveTab('configured')}
          className="device-tab-btn"
          style={{
            backgroundColor: activeTab === 'configured' ? 'rgba(59, 130, 246, 0.15)' : 'var(--card-bg)',
            border: activeTab === 'configured' ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
            color: activeTab === 'configured' ? 'var(--primary)' : 'var(--text-muted)'
          }}
        >
          {isMobile ? `APs (${bindings.length})` : `Config AP (${bindings.length})`}
        </button>
        <button 
          onClick={() => setActiveTab('bindings')}
          className="device-tab-btn"
          style={{
            backgroundColor: activeTab === 'bindings' ? 'rgba(59, 130, 246, 0.15)' : 'var(--card-bg)',
            border: activeTab === 'bindings' ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
            color: activeTab === 'bindings' ? 'var(--primary)' : 'var(--text-muted)'
          }}
        >
          {isMobile ? `IP Bind (${allBindings.length})` : `IP Binding (${allBindings.length})`}
        </button>
        <button 
          onClick={() => setActiveTab('scan')}
          className="device-tab-btn"
          style={{
            backgroundColor: activeTab === 'scan' ? 'rgba(59, 130, 246, 0.15)' : 'var(--card-bg)',
            border: activeTab === 'scan' ? '1px solid var(--primary)' : '1px solid var(--glass-border)',
            color: activeTab === 'scan' ? 'var(--primary)' : 'var(--text-muted)'
          }}
        >
          {isMobile ? `Scan (${networkClients.length})` : `Scan Clients (${networkClients.length})`}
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
                className={`list-item-card ap-card-grid ${!ap.isOnline ? 'offline' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedAp(ap)}
              >
                {/* 1. Icon */}
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', flexShrink: 0 }}>
                  <Wifi size={18} color="var(--primary)" style={{ opacity: 0.9 }} />
                  <div style={{ 
                    position: 'absolute', 
                    bottom: '-2px', 
                    left: '-2px', 
                    width: '10px', 
                    height: '10px', 
                    borderRadius: '50%', 
                    backgroundColor: ap.isOnline ? '#22c55e' : 'var(--text-muted)',
                    border: '1.5px solid var(--card-bg)' 
                  }} />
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
                          return parts[1] || parts[0] || 'Access Point';
                        }
                        return comment || 'AP Bypassed';
                      })()}
                    </span>
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'monospace', marginTop: '2px' }}>
                    {(ap['mac-address'] || ap.mac || '').toUpperCase()}
                  </div>
                </div>

                {/* 4. Action */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px' }} onClick={(e) => e.stopPropagation()}>
                  {getApBrandBadge(ap.comment || '', ap.comment || '')}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedAp(ap);
                    }}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255, 255, 255, 0.05)',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--glass-border)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease'
                    }}
                    title="View AP Details"
                  >
                    <Info size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* IP Bindings Tab View */}
      {activeTab === 'bindings' && (
        filteredAllBindings.length === 0 ? (
          <div style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: '40px', marginTop: '40px', display: 'flex', flexDirection: 'column' }}>
            <ShieldCheck size={44} color="var(--text-muted)" style={{ opacity: 0.5 }} />
            <p style={{ marginTop: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13px' }}>
              {searchQuery ? 'No matching IP bindings' : 'No IP bindings configured'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredAllBindings.map((binding) => {
              const type = binding.type || 'regular';
              const mac = binding['mac-address'] || '';
              const ip = binding.address || 'Dynamic';
              const comment = binding.comment || '';

              const getBindingIcon = () => {
                if (type === 'blocked') {
                  return <Lock size={18} color="#ef4444" />;
                }
                if (type === 'bypassed') {
                  return <Unlock size={18} color="#22c55e" />;
                }
                return <Link size={18} color="var(--primary)" />;
              };

              const getTypeBadge = () => {
                if (type === 'bypassed') {
                  return null;
                }
                let color = 'var(--primary)';
                let bgColor = 'rgba(59, 130, 246, 0.1)';
                if (type === 'blocked') {
                  color = '#ef4444';
                  bgColor = 'rgba(239, 68, 68, 0.1)';
                }
                return (
                  <span style={{ 
                    fontSize: '9px', 
                    fontWeight: '700', 
                    padding: '2px 6px', 
                    borderRadius: '4px', 
                    backgroundColor: bgColor, 
                    color: color,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    {type}
                  </span>
                );
              };

              return (
                <div
                  key={binding['.id']}
                  className={`list-item-card scan-client-card-grid ${!binding.isOnline ? 'offline' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedAp(binding)}
                >
                  {/* 1. Icon */}
                  <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'var(--secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', flexShrink: 0 }}>
                    {getBindingIcon()}
                    <div style={{ 
                      position: 'absolute', 
                      bottom: '-2px', 
                      left: '-2px', 
                      width: '10px', 
                      height: '10px', 
                      borderRadius: '50%', 
                      backgroundColor: binding.isOnline ? '#22c55e' : 'var(--text-muted)',
                      border: '1.5px solid var(--card-bg)' 
                    }} />
                  </div>

                  {/* 2. Details */}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '2px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {comment || 'Unnamed Device'}
                      </span>
                      {getTypeBadge()}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                      {mac.toUpperCase()}
                    </div>
                  </div>

                  {/* 4. Action */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px' }} onClick={(e) => e.stopPropagation()}>
                    {getApBrandBadge(comment || '', comment || '')}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAp(binding);
                      }}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        color: 'var(--text-muted)',
                        border: '1px solid var(--glass-border)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s ease'
                      }}
                      title="View Binding Details"
                    >
                      <Info size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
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
            {filteredClients.map((client: any) => (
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
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'monospace', marginTop: '2px' }}>
                    {(client.mac || client.macAddress || '').toUpperCase()}
                  </div>
                </div>

                {/* 4. Action Button */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px' }}>
                  {getApBrandBadge('', client.name || '')}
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
                onClick={closeAddModal}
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
                  <option value="UniFi AP" style={{ backgroundColor: 'var(--background)' }}>UniFi AP</option>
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
                  onClick={closeAddModal}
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

      {/* AP Details Modal */}
      {selectedAp && (
        <div className="modal-overlay" onClick={() => setSelectedAp(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Access Point Details</h3>
              <button className="modal-close-btn" onClick={() => setSelectedAp(null)}>×</button>
            </div>
            
            <div className="modal-body">
              <div className="detail-row">
                <span className="detail-label">Status:</span>
                <span className="detail-value font-semibold" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: selectedAp.isOnline ? '#22c55e' : 'var(--text-muted)' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: selectedAp.isOnline ? '#22c55e' : 'var(--text-muted)' }} />
                  {selectedAp.isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">AP Model / Device:</span>
                <span className="detail-value font-semibold">
                  {(() => {
                    const comment = selectedAp.comment || '';
                    if (comment.startsWith('AP:')) {
                      const apDetails = comment.substring(3).trim();
                      const parts = apDetails.split(' - ');
                      return parts[0] || 'Access Point';
                    }
                    return 'AP Bypassed';
                  })()}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Comment Name:</span>
                <span className="detail-value">
                  {(() => {
                    const comment = selectedAp.comment || '';
                    if (comment.startsWith('AP:')) {
                      const apDetails = comment.substring(3).trim();
                      const parts = apDetails.split(' - ');
                      return parts[1] || parts[0] || 'Access Point';
                    }
                    return comment || 'AP Bypassed';
                  })()}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">IP Address:</span>
                <span className="detail-value monospace">{selectedAp.address || 'Not Assigned / Dynamic'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">MAC Address:</span>
                <span className="detail-value monospace">{(selectedAp['mac-address'] || '').toUpperCase()}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Brand / Vendor:</span>
                <span className="detail-value">
                  {getApBrandBadge(selectedAp.comment || '', selectedAp.comment || '')}
                </span>
              </div>
              {selectedAp.type && (
                <div className="detail-row">
                  <span className="detail-label">Binding Type:</span>
                  <span className="detail-value" style={{ textTransform: 'capitalize', fontWeight: 'bold' }}>
                    {selectedAp.type}
                  </span>
                </div>
              )}
            </div>
            
            <div className="modal-footer" style={{ gap: '10px' }}>
              {!(selectedAp.comment || '').startsWith('AP:') && (
                <button
                  className="modal-action-btn primary"
                  onClick={() => {
                    const mac = selectedAp['mac-address'] || selectedAp.macAddress || selectedAp.mac || '';
                    setApMac(mac);
                    const ip = selectedAp.address || selectedAp.ip || '';
                    setApIp(ip === 'N/A' || ip === 'Dynamic' ? '' : ip);
                    
                    const commentName = selectedAp.comment || '';
                    setApComment(commentName);
                    
                    const nameLower = commentName.toLowerCase();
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
                    } else if (nameLower.includes('unifi') || nameLower.includes('ubiquiti') || nameLower.includes('uap')) {
                      detectedModel = 'UniFi AP';
                    } else if (nameLower.includes('grandstream') || nameLower.includes('gwn')) {
                      detectedModel = 'Grandstream AP';
                    } else if (nameLower.includes('tplink') || nameLower.includes('tp-link')) {
                      detectedModel = 'TP-Link AP (Other)';
                    } else if (commentName && commentName !== 'DHCP Client' && commentName !== 'Active Client' && commentName !== 'Offline Client') {
                      detectedModel = 'Other / Custom AP';
                      detectedCustom = commentName;
                    } else {
                      detectedModel = 'Other / Custom AP';
                      detectedCustom = 'Custom AP';
                    }

                    setApModel(detectedModel);
                    setCustomModel(detectedCustom);
                    setConvertingBindingId(selectedAp['.id'] || null);
                    setSelectedAp(null);
                    setIsModalOpen(true);
                  }}
                >
                  <Wifi size={14} />
                  Add to AP
                </button>
              )}
              <button
                className="modal-action-btn kick"
                onClick={() => {
                  handleDeleteAP(selectedAp);
                  setSelectedAp(null);
                }}
              >
                <Trash2 size={14} />
                {selectedAp.comment?.startsWith('AP:') ? 'Remove AP Bypass' : selectedAp.type === 'bypassed' ? 'Remove Bypass' : 'Remove Binding'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
