"use client";

import React, { useState, useEffect } from 'react';
import { fetchIpBindingsAPI, addIpBindingAPI, removeIpBindingAPI, fetchNetworkClientsAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Plus, Trash2, Wifi, X, ShieldCheck, Info, Tag, Clock } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';
import { useLanguage } from '@/context/LanguageContext';

export default function AccessPointsPage() {
  const { showAlert, showConfirm } = useModal();
  const { t, isRtl } = useLanguage();
  const [addMethod, setAddMethod] = useState<'manual' | 'binding' | 'scan'>('manual');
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

  // Custom Dropdown States
  const [bindingSearch, setBindingSearch] = useState('');
  const [scanSearch, setScanSearch] = useState('');
  const [isBindingDropdownOpen, setIsBindingDropdownOpen] = useState(false);
  const [isScanDropdownOpen, setIsScanDropdownOpen] = useState(false);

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
    setAddMethod('manual');
    setBindingSearch('');
    setScanSearch('');
    setIsBindingDropdownOpen(false);
    setIsScanDropdownOpen(false);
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
        const matched = fetchedClients.find((c: any) => (c.macAddress || c.mac || '').toLowerCase() === mac);
        return {
          ...b,
          isOnline: matched ? matched.isOnline : false,
          interface: matched?.interface || '',
          lastSeen: matched?.lastSeen || '',
          uptime: matched?.uptime || ''
        };
      });

      const allBindingsWithStatus = fetchedBindings.map((b: any) => {
        const mac = (b['mac-address'] || '').toLowerCase();
        const matched = fetchedClients.find((c: any) => (c.macAddress || c.mac || '').toLowerCase() === mac);
        return {
          ...b,
          isOnline: matched ? matched.isOnline : false,
          interface: matched?.interface || '',
          lastSeen: matched?.lastSeen || '',
          uptime: matched?.uptime || ''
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

  const availableBindingsForSelection = allBindings.filter((b: any) => {
    const comment = b.comment || '';
    return !(comment.startsWith('AP:') || 
      comment.toLowerCase().includes('ap bypassed') ||
      comment.toLowerCase().includes('tp-link ap') ||
      comment.toLowerCase().includes('ruijie ap') ||
      comment.toLowerCase().includes('grandstream ap'));
  });

  const filteredAvailableBindings = availableBindingsForSelection.filter((b: any) => 
    (b.comment || '').toLowerCase().includes(bindingSearch.toLowerCase()) ||
    (b['mac-address'] || '').toLowerCase().includes(bindingSearch.toLowerCase()) ||
    (b.address || '').toLowerCase().includes(bindingSearch.toLowerCase())
  );

  const filteredDropdownClients = networkClients.filter((c: any) => 
    (c.name || '').toLowerCase().includes(scanSearch.toLowerCase()) ||
    (c.mac || c.macAddress || '').toLowerCase().includes(scanSearch.toLowerCase()) ||
    (c.ip || c.ipAddress || '').toLowerCase().includes(scanSearch.toLowerCase())
  );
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

  const detectModelFromName = (name: string) => {
    const nameLower = (name || '').toLowerCase();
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
    } else if (name && name !== 'DHCP Client' && name !== 'Active Client' && name !== 'Offline Client') {
      detectedModel = 'Other / Custom AP';
      detectedCustom = name;
    } else {
      detectedModel = 'Other / Custom AP';
      detectedCustom = 'Custom AP';
    }

    setApModel(detectedModel);
    setCustomModel(detectedCustom);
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

  if (!routerId) return null;

  if (isLoading && bindings.length === 0 && allBindings.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <LoadingSpinner message={t('aps.loadingDevices')} />
      </div>
    );
  }

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {actionLoading && <LoadingSpinner overlay message={t('aps.loadingDevices')} />}
      
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          {t('aps.title')}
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
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#fff' }}>{t('aps.addBypassBtn')}</span>
          </button>
          <button onClick={() => mutate()} disabled={isLoading || isValidating || actionLoading} style={{ padding: '4px', background: 'none', border: 'none', cursor: 'pointer' }}>
            {(isLoading || isValidating || actionLoading) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--card-bg)', borderRadius: '10px', borderWidth: '1.2px', borderStyle: 'solid', borderColor: 'var(--glass-border)', padding: '0 10px', height: '38px', marginBottom: '16px' }}>
        <Search size={16} color="var(--text-muted)" style={{ marginRight: '6px' }} />
        <input 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('aps.searchPlaceholder')}
          style={{ flex: 1, fontSize: '12px', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none' }}
        />
        {searchQuery.length > 0 && (
          <button onClick={() => setSearchQuery('')} style={{ display: 'flex', background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={16} color="var(--text-muted)" />
          </button>
        )}
      </div>

      {/* Configured APs View */}
      {filteredBindings.length === 0 ? (
        <div style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: '40px', marginTop: '40px', display: 'flex', flexDirection: 'column' }}>
          <Wifi size={44} color="var(--text-muted)" style={{ opacity: 0.5 }} />
          <p style={{ marginTop: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13px' }}>
            {searchQuery ? t('aps.noScanned') : t('aps.noAps')}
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
              {t('aps.addBypassBtn')}
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filteredBindings.map((ap) => (
            <div
              key={ap['.id']}
              className={`user-card-compact ${!ap.isOnline ? 'offline' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedAp(ap)}
            >
              {/* Column 1: Icon & Status dot */}
              <div className="user-col-icon">
                <Wifi size={16} color="var(--primary)" style={{ opacity: 0.9 }} />
                <div className="status-dot" style={{ 
                  backgroundColor: ap.isOnline ? '#22c55e' : 'var(--text-muted)'
                }} />
              </div>

              {/* Column 2: Name */}
              <div className="user-col-info">
                <span className="user-name">
                  {(() => {
                    const comment = ap.comment || '';
                    if (comment.startsWith('AP:')) {
                      const apDetails = comment.substring(3).trim();
                      const parts = apDetails.split(' - ');
                      return parts[1] || parts[0] || t('aps.apBadge');
                    }
                    return comment || t('aps.bypassedBadge');
                  })()}
                </span>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                  {(ap['mac-address'] || ap.mac || '').toUpperCase()}
                </span>
              </div>

              {/* Badges Wrapper */}
              <div className="badges-wrapper ap-badges-container">
                {ap.interface ? (
                  <div className="badge-cell">
                    <span className="badge-profile">
                      <Tag size={10} color="var(--text-muted)" />
                      {isRtl ? 'المنفذ' : 'Port'}: {ap.interface}
                    </span>
                  </div>
                ) : null}

                {(() => {
                  const brandBadge = getApBrandBadge(ap.comment || '', ap.comment || '');
                  return brandBadge ? (
                    <div className="badge-cell">
                      {brandBadge}
                    </div>
                  ) : null;
                })()}

                {ap.isOnline && ap.lastSeen ? (
                  <div className="badge-cell">
                    <span className="badge-time active">
                      <Clock size={10} />
                      {isRtl ? 'آخر ظهور' : 'Seen'}: {ap.lastSeen}
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Column 5: Action */}
              <div className="user-col-action" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedAp(ap);
                  }}
                  className="info-btn"
                  title={t('aps.detailsTitle')}
                >
                  <Info size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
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
                  {t('aps.addModalTitle')}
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

            {/* Adding Method Segmented Selector */}
            <div style={{
              display: 'flex',
              padding: '4px',
              backgroundColor: 'var(--secondary)',
              borderRadius: '8px',
              margin: '16px 20px 0',
              border: '1px solid var(--glass-border)'
            }}>
              {(['manual', 'binding', 'scan'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => {
                    setAddMethod(method);
                    setApMac('');
                    setApIp('');
                    setApComment('');
                    setConvertingBindingId(null);
                  }}
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    backgroundColor: addMethod === method ? 'var(--card-bg)' : 'transparent',
                    color: addMethod === method ? 'var(--primary)' : 'var(--text-muted)',
                    boxShadow: addMethod === method ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {method === 'manual' ? (isRtl ? 'يدوي' : 'Manual') : method === 'binding' ? (isRtl ? 'ربط IP' : 'IP Binding') : (isRtl ? 'الأجهزة المتصلة' : 'Scan Client')}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddAP} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Conditional dropdowns based on method */}
              {addMethod === 'binding' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
                    {isRtl ? 'اختر ارتباط IP' : 'Select IP Binding'}
                  </label>
                  <div style={{ position: 'relative' }}>
                    {/* Dropdown Toggle Button */}
                    <button
                      type="button"
                      onClick={() => setIsBindingDropdownOpen(!isBindingDropdownOpen)}
                      style={{
                        width: '100%',
                        height: '38px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--card-bg)',
                        border: '1px solid var(--glass-border)',
                        padding: '0 12px',
                        fontSize: '13px',
                        color: 'var(--foreground)',
                        textAlign: isRtl ? 'right' : 'left',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        outline: 'none'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '90%' }}>
                        {convertingBindingId ? (
                          (() => {
                            const selected = allBindings.find((x: any) => x['.id'] === convertingBindingId);
                            return selected ? (
                              `${selected.comment || (isRtl ? 'غير مسمى' : 'Unnamed')} (${selected.address || (isRtl ? 'ديناميكي' : 'Dynamic')})`
                            ) : (isRtl ? '-- اختر ربط IP --' : '-- Choose IP Binding --');
                          })()
                        ) : (isRtl ? '-- اختر ربط IP --' : '-- Choose IP Binding --')}
                      </span>
                      <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
                    </button>

                    {/* Dropdown Options Popup */}
                    {isBindingDropdownOpen && (
                      <>
                        {/* Invisible overlay to close dropdown on click outside */}
                        <div 
                          onClick={() => {
                            setIsBindingDropdownOpen(false);
                            setBindingSearch('');
                          }} 
                          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }} 
                        />
                        
                        <div style={{
                          position: 'absolute',
                          top: '42px',
                          left: 0,
                          right: 0,
                          backgroundColor: 'var(--background)',
                          border: '1px solid var(--glass-border)',
                          borderRadius: '8px',
                          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
                          zIndex: 1001,
                          maxHeight: '220px',
                          display: 'flex',
                          flexDirection: 'column',
                          overflow: 'hidden'
                        }}>
                          {/* Dropdown search input */}
                          <div style={{ padding: '6px', borderBottom: '1px solid var(--glass-border)', backgroundColor: 'var(--card-bg)', display: 'flex', alignItems: 'center' }}>
                            <input
                              value={bindingSearch}
                              onChange={(e) => setBindingSearch(e.target.value)}
                              placeholder={isRtl ? 'البحث عن الارتباطات...' : 'Search bindings...'}
                              style={{
                                width: '100%',
                                height: '28px',
                                borderRadius: '6px',
                                backgroundColor: 'var(--background)',
                                border: '1px solid var(--glass-border)',
                                padding: '0 8px',
                                fontSize: '11px',
                                color: 'var(--foreground)',
                                outline: 'none'
                              }}
                            />
                          </div>

                          {/* Scrollable list */}
                          <div style={{ overflowY: 'auto', flex: 1 }} className="custom-scroll">
                            {filteredAvailableBindings.length === 0 ? (
                              <div style={{ padding: '12px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center' }}>
                                {isRtl ? 'لم يتم العثور على ارتباطات' : 'No bindings found'}
                              </div>
                            ) : (
                              filteredAvailableBindings.map((b: any) => (
                                <div
                                  key={b['.id']}
                                  onClick={() => {
                                    setApMac(b['mac-address'] || '');
                                    setApIp(b.address || '');
                                    setApComment(b.comment || '');
                                    setConvertingBindingId(b['.id']);
                                    detectModelFromName(b.comment || '');
                                    setIsBindingDropdownOpen(false);
                                    setBindingSearch('');
                                  }}
                                  style={{
                                    padding: '8px 12px',
                                    borderBottom: '1px solid var(--glass-border)',
                                    cursor: 'pointer',
                                    backgroundColor: convertingBindingId === b['.id'] ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '2px'
                                  }}
                                  className="dropdown-item-hover"
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '75%' }}>
                                      {b.comment || (isRtl ? 'جهاز غير مسمى' : 'Unnamed Device')}
                                    </span>
                                    <span style={{ 
                                      fontSize: '8px', 
                                      fontWeight: '700', 
                                      padding: '1px 4px', 
                                      borderRadius: '3px', 
                                      backgroundColor: b.type === 'blocked' ? 'rgba(239, 68, 68, 0.15)' : b.type === 'bypassed' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                                      color: b.type === 'blocked' ? '#ef4444' : b.type === 'bypassed' ? '#4ade80' : '#60a5fa',
                                      textTransform: 'uppercase'
                                    }}>
                                      {b.type || (isRtl ? 'عادي' : 'regular')}
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: 'var(--text-muted)' }}>
                                    <span>{b.address || (isRtl ? 'ديناميكي' : 'Dynamic')}</span>
                                    <span>{(b['mac-address'] || '').toUpperCase()}</span>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {addMethod === 'scan' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
                    {isRtl ? 'اختر جهاز متصل' : 'Select Scan Client'}
                  </label>
                  <div style={{ position: 'relative' }}>
                    {/* Dropdown Toggle Button */}
                    <button
                      type="button"
                      onClick={() => setIsScanDropdownOpen(!isScanDropdownOpen)}
                      style={{
                        width: '100%',
                        height: '38px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--card-bg)',
                        border: '1px solid var(--glass-border)',
                        padding: '0 12px',
                        fontSize: '13px',
                        color: 'var(--foreground)',
                        textAlign: isRtl ? 'right' : 'left',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        outline: 'none'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '90%' }}>
                        {apMac && !convertingBindingId ? (
                          (() => {
                            const selected = networkClients.find((x: any) => (x.mac || x.macAddress || '').toLowerCase() === apMac.toLowerCase());
                            return selected ? (
                              `${selected.name || (isRtl ? 'غير مسمى' : 'Unnamed')} (${selected.ip || selected.ipAddress || (isRtl ? 'ديناميكي' : 'Dynamic')})`
                            ) : (isRtl ? '-- اختر جهاز متصل --' : `-- Choose Scan Client --`);
                          })()
                        ) : (isRtl ? '-- اختر جهاز متصل --' : '-- Choose Scan Client --')}
                      </span>
                      <span style={{ fontSize: '10px', opacity: 0.7 }}>▼</span>
                    </button>

                    {/* Dropdown Options Popup */}
                    {isScanDropdownOpen && (
                      <>
                        {/* Invisible overlay to close dropdown on click outside */}
                        <div 
                          onClick={() => {
                            setIsScanDropdownOpen(false);
                            setScanSearch('');
                          }} 
                          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }} 
                        />
                        
                        <div style={{
                          position: 'absolute',
                          top: '42px',
                          left: 0,
                          right: 0,
                          backgroundColor: 'var(--background)',
                          border: '1px solid var(--glass-border)',
                          borderRadius: '8px',
                          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
                          zIndex: 1001,
                          maxHeight: '220px',
                          display: 'flex',
                          flexDirection: 'column',
                          overflow: 'hidden'
                        }}>
                          {/* Dropdown search input */}
                          <div style={{ padding: '6px', borderBottom: '1px solid var(--glass-border)', backgroundColor: 'var(--card-bg)', display: 'flex', alignItems: 'center' }}>
                            <input
                              value={scanSearch}
                              onChange={(e) => setScanSearch(e.target.value)}
                              placeholder={isRtl ? 'البحث عن الأجهزة المتصلة...' : 'Search scan clients...'}
                              style={{
                                width: '100%',
                                height: '28px',
                                borderRadius: '6px',
                                backgroundColor: 'var(--background)',
                                border: '1px solid var(--glass-border)',
                                padding: '0 8px',
                                fontSize: '11px',
                                color: 'var(--foreground)',
                                outline: 'none'
                              }}
                            />
                          </div>

                          {/* Scrollable list */}
                          <div style={{ overflowY: 'auto', flex: 1 }} className="custom-scroll">
                            {filteredDropdownClients.length === 0 ? (
                              <div style={{ padding: '12px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center' }}>
                                {isRtl ? 'لم يتم العثور على عملاء' : 'No clients found'}
                              </div>
                            ) : (
                              filteredDropdownClients.map((c: any) => {
                                const mac = c.mac || c.macAddress || '';
                                const ip = c.ip || c.ipAddress || '';
                                const isSelected = apMac.toLowerCase() === mac.toLowerCase() && !convertingBindingId;
                                
                                return (
                                  <div
                                    key={c.id}
                                    onClick={() => {
                                      setApMac(mac);
                                      setApIp(ip === 'N/A' ? '' : ip);
                                      setApComment(c.name || '');
                                      setConvertingBindingId(null);
                                      detectModelFromName(c.name || '');
                                      setIsScanDropdownOpen(false);
                                      setScanSearch('');
                                    }}
                                    style={{
                                      padding: '8px 12px',
                                      borderBottom: '1px solid var(--glass-border)',
                                      cursor: 'pointer',
                                      backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '2px'
                                    }}
                                    className="dropdown-item-hover"
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                      <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '80%' }}>
                                        {c.name || (isRtl ? 'عميل غير مسمى' : 'Unnamed Client')}
                                      </span>
                                      <span style={{ 
                                        width: '6px', 
                                        height: '6px', 
                                        borderRadius: '50%', 
                                        backgroundColor: c.isOnline ? '#22c55e' : 'var(--text-muted)' 
                                      }} />
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: 'var(--text-muted)' }}>
                                      <span>{ip}</span>
                                      <span>{mac.toUpperCase()}</span>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
                  {isRtl ? 'عنوان MAC *' : 'MAC Address *'}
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
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {isRtl ? 'عنوان IP (اختياري)' : 'IP Address (Optional)'}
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
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  {isRtl ? 'طراز جهاز البث *' : 'AP Model *'}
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
                  <option value="TP-Link AP (Other)" style={{ backgroundColor: 'var(--background)' }}>{isRtl ? 'تي بي لينك (آخر)' : 'TP-Link AP (Other)'}</option>
                  <option value="Ruijie RAP2260" style={{ backgroundColor: 'var(--background)' }}>Ruijie RAP2260</option>
                  <option value="Ruijie RAP6262" style={{ backgroundColor: 'var(--background)' }}>Ruijie RAP6262</option>
                  <option value="Ruijie AP (Other)" style={{ backgroundColor: 'var(--background)' }}>{isRtl ? 'رويجي (آخر)' : 'Ruijie AP (Other)'}</option>
                  <option value="UniFi AP" style={{ backgroundColor: 'var(--background)' }}>UniFi AP</option>
                  <option value="Grandstream AP" style={{ backgroundColor: 'var(--background)' }}>Grandstream AP</option>
                  <option value="Other / Custom AP" style={{ backgroundColor: 'var(--background)' }}>{isRtl ? 'آخر / مخصص' : 'Other / Custom AP'}</option>
                </select>
              </div>

              {apModel === 'Other / Custom AP' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    {isRtl ? 'اسم الطراز المخصص *' : 'Custom Model Name *'}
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
                  {isRtl ? 'الموقع / ملاحظة (اختياري)' : 'Location / Note (Optional)'}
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
                  {isRtl ? 'إلغاء' : 'Cancel'}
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
                  {t('aps.saveBypassBtn')}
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
              <h3 className="modal-title">{isRtl ? 'تفاصيل جهاز البث' : 'Access Point Details'}</h3>
              <button className="modal-close-btn" onClick={() => setSelectedAp(null)}>×</button>
            </div>
            
            <div className="modal-body">
              <div className="detail-row">
                <span className="detail-label">{isRtl ? 'الحالة:' : 'Status:'}</span>
                <span className="detail-value font-semibold" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: selectedAp.isOnline ? '#22c55e' : 'var(--text-muted)' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: selectedAp.isOnline ? '#22c55e' : 'var(--text-muted)' }} />
                  {selectedAp.isOnline ? (isRtl ? 'متصل' : 'Online') : (isRtl ? 'غير متصل' : 'Offline')}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{isRtl ? 'طراز جهاز البث / الجهاز:' : 'AP Model / Device:'}</span>
                <span className="detail-value font-semibold">
                  {(() => {
                    const comment = selectedAp.comment || '';
                    if (comment.startsWith('AP:')) {
                      const apDetails = comment.substring(3).trim();
                      const parts = apDetails.split(' - ');
                      return parts[0] || (isRtl ? 'جهاز بث' : 'Access Point');
                    }
                    return isRtl ? 'جهاز بث مستثنى' : 'AP Bypassed';
                  })()}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{isRtl ? 'الاسم بالتعليقات:' : 'Comment Name:'}</span>
                <span className="detail-value">
                  {(() => {
                    const comment = selectedAp.comment || '';
                    if (comment.startsWith('AP:')) {
                      const apDetails = comment.substring(3).trim();
                      const parts = apDetails.split(' - ');
                      return parts[1] || parts[0] || (isRtl ? 'جهاز بث' : 'Access Point');
                    }
                    return comment || (isRtl ? 'جهاز بث مستثنى' : 'AP Bypassed');
                  })()}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{isRtl ? 'عنوان IP:' : 'IP Address:'}</span>
                <span className="detail-value monospace">{selectedAp.address || (isRtl ? 'غير معين / ديناميكي' : 'Not Assigned / Dynamic')}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{isRtl ? 'العنوان الفيزيائي MAC:' : 'MAC Address:'}</span>
                <span className="detail-value monospace">{(selectedAp['mac-address'] || '').toUpperCase()}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{isRtl ? 'الشركة المصنعة / المورد:' : 'Brand / Vendor:'}</span>
                <span className="detail-value">
                  {getApBrandBadge(selectedAp.comment || '', selectedAp.comment || '')}
                </span>
              </div>
              {selectedAp.interface && (
                <div className="detail-row">
                  <span className="detail-label">{isRtl ? 'المنفذ المتصل:' : 'Connected Interface:'}</span>
                  <span className="detail-value font-semibold" style={{ color: '#c084fc' }}>
                    {selectedAp.interface}
                  </span>
                </div>
              )}
              {selectedAp.lastSeen && (
                <div className="detail-row">
                  <span className="detail-label">{isRtl ? 'آخر ظهور نشط:' : 'Last Seen Active:'}</span>
                  <span className="detail-value monospace">
                    {selectedAp.lastSeen} {isRtl ? 'مضت' : 'ago'}
                  </span>
                </div>
              )}
              {selectedAp.uptime && (
                <div className="detail-row">
                  <span className="detail-label">{isRtl ? 'زمن الجلسة:' : 'Session Uptime:'}</span>
                  <span className="detail-value monospace">
                    {selectedAp.uptime}
                  </span>
                </div>
              )}
              {selectedAp.type && (
                <div className="detail-row">
                  <span className="detail-label">{isRtl ? 'نوع الربط:' : 'Binding Type:'}</span>
                  <span className="detail-value" style={{ textTransform: 'capitalize', fontWeight: 'bold' }}>
                    {selectedAp.type === 'blocked' ? (isRtl ? 'محظور' : 'Blocked') : selectedAp.type === 'bypassed' ? (isRtl ? 'مستثنى' : 'Bypassed') : selectedAp.type === 'regular' ? (isRtl ? 'عادي' : 'Regular') : selectedAp.type}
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
                  {t('aps.bypassDeviceBtn')}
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
                {selectedAp.comment?.startsWith('AP:') ? (isRtl ? 'حذف جهاز البث' : 'Remove AP Bypass') : selectedAp.type === 'bypassed' ? (isRtl ? 'إلغاء الاستثناء' : 'Remove Bypass') : (isRtl ? 'حذف الربط' : 'Remove Binding')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
