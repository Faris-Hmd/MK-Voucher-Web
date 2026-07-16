"use client";
 
import React, { useState, useEffect } from 'react';
import { 
  removeActiveSessionAPI, 
  formatUptimeAPI, 
  fetchNetworkClientsAPI, 
  fetchIpBindingsAPI, 
  addIpBindingAPI, 
  removeIpBindingAPI 
} from '@/api';
import { useModal } from '@/context/ModalContext';
import { 
  RefreshCcw, 
  Search, 
  Smartphone, 
  Tablet, 
  Laptop, 
  Users, 
  XCircle, 
  Ticket, 
  Clock, 
  Tag, 
  Wifi, 
  Info, 
  AlertTriangle, 
  CheckCircle, 
  Database 
} from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
import useSWR from 'swr';
import { useLanguage } from '@/context/LanguageContext';

export default function UsersPage() {
  const { t, isRtl } = useLanguage();
  const { showAlert, showConfirm } = useModal();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const [routerId, setRouterId] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRouterId(localStorage.getItem('selectedRouterId') || 'default');
    }
  }, []);

  const formatBytes = (bytes: string | number) => {
    const b = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;
    if (isNaN(b) || b === 0) return '0 MB';
    if (b >= 1024 * 1024 * 1024) return (b / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
    return Math.floor(b / (1024 * 1024)) + ' MB';
  };

  const getDeviceIcon = (deviceName: string, comment: string, isBypassed?: boolean) => {
    const name = (deviceName || '').toLowerCase();
    const comm = (comment || '').toLowerCase();
    const isAPName = comm.startsWith('ap:') || 
                     comm.includes('ap bypassed') ||
                     comm.includes('tp-link ap') ||
                     comm.includes('ruijie ap') ||
                     comm.includes('grandstream ap') ||
                     name.includes('eap225') || 
                     name.includes('eap-225') || 
                     name.includes('eap610') || 
                     name.includes('eap-610') || 
                     name.includes('cpe510') || 
                     name.includes('cpe-510') || 
                     name.includes('cpe710') || 
                     name.includes('cpe-710') || 
                     name.includes('ruijie') ||
                     name.includes('grandstream') ||
                     name.includes('tp-link ap') ||
                     name.includes('unifi') ||
                     name.includes('ubiquiti');
    if (isBypassed || isAPName) {
      return <Wifi size={16} color="var(--primary)" style={{ opacity: 0.9 }} />;
    }
    if (name.includes('phone') || name.includes('iphone') || name.includes('android') || name.includes('galaxy') || name.includes('redmi') || name.includes('pixel') || name.includes('huawei') || name.includes('oppo') || name.includes('vivo') || name.includes('xiaomi')) {
      return <Smartphone size={16} color="var(--foreground)" style={{ opacity: 0.8 }} />;
    }
    if (name.includes('pad') || name.includes('ipad') || name.includes('tablet') || name.includes('tab')) {
      return <Tablet size={16} color="var(--foreground)" style={{ opacity: 0.8 }} />;
    }
    return <Laptop size={16} color="var(--foreground)" style={{ opacity: 0.8 }} />;
  };

  const { data: clientsList, error, mutate, isValidating } = useSWR(
    routerId ? ['users', routerId] : null,
    async () => {
      const [clients, bindings] = await Promise.all([
        fetchNetworkClientsAPI(),
        fetchIpBindingsAPI().catch(() => [])
      ]);

      const bypassedBindings = bindings.filter((b: any) => b.type === 'bypassed');

      const unifiedClients = clients.map((c: any) => {
        const mac = c.macAddress || c.mac;
        const macLower = (mac || '').toLowerCase();
        const binding = bypassedBindings.find((b: any) => (b['mac-address'] || '').toLowerCase() === macLower);
        const hasBypassBinding = !!binding;
        const nameLower = (c.name || '').toLowerCase();
        const comment = binding ? (binding.comment || '') : '';
        const isAP = hasBypassBinding || 
                     nameLower.includes('eap225') || 
                     nameLower.includes('eap-225') || 
                     nameLower.includes('eap610') || 
                     nameLower.includes('eap-610') || 
                     nameLower.includes('cpe510') || 
                     nameLower.includes('cpe-510') || 
                     nameLower.includes('cpe710') || 
                     nameLower.includes('cpe-710') || 
                     nameLower.includes('ruijie') ||
                     nameLower.includes('grandstream') ||
                     nameLower.includes('tp-link ap') ||
                     nameLower.includes('unifi') ||
                     nameLower.includes('ubiquiti');

        return {
          id: c.id,
          sessionId: c.sessionId,
          name: c.name,
          ip: c.ipAddress || 'N/A',
          mac: mac,
          isOnline: c.isOnline,
          isAP,
          hasBypassBinding,
          bindingId: binding ? binding['.id'] : null,
          comment,
          usage: c.isOnline ? formatBytes((parseInt(c.bytesIn, 10) || 0) + (parseInt(c.bytesOut, 10) || 0)) : '—',
          session: c.isOnline ? formatUptimeAPI(c.uptime) : '—',
          rawSession: c.sessionId ? { '.id': c.sessionId } : null,
          profile: c.profile || 'default',
          timeLeft: c.timeLeft || '',
          voucherCode: c.voucherCode || ''
        };
      });

      const seen = new Set<string>();
      const deduplicatedClients = unifiedClients.filter((c: any) => {
        if (!c.ip || c.ip === 'N/A') return true;
        if (seen.has(c.ip)) return false;
        seen.add(c.ip);
        return true;
      });

      deduplicatedClients.sort((a: any, b: any) => {
        // 1. Online vs Offline
        if (a.isOnline !== b.isOnline) {
          return a.isOnline ? -1 : 1;
        }

        // If both are online
        if (a.isOnline) {
          // Standard clients first, APs grouped below standard client listings
          if (a.isAP !== b.isAP) {
            return a.isAP ? 1 : -1; // APs go last
          }

          // If both are standard clients
          if (!a.isAP && !b.isAP) {
            const aHasVoucher = !!a.voucherCode && a.profile !== 'default';
            const bHasVoucher = !!b.voucherCode && b.profile !== 'default';
            if (aHasVoucher !== bHasVoucher) {
              return aHasVoucher ? -1 : 1; // Custom profiles first
            }
          }
        } else {
          // If both are offline, group offline APs below offline standard clients
          if (a.isAP !== b.isAP) {
            return a.isAP ? 1 : -1;
          }
        }

        // Fallback: Alphabetical
        const nameA = a.name || '';
        const nameB = b.name || '';
        return nameA.localeCompare(nameB);
      });

      return deduplicatedClients;
    },
    {
      refreshInterval: 30000,
      revalidateOnFocus: true,
      revalidateIfStale: true,
      dedupingInterval: 15000
    }
  );

  const data = clientsList || [];
  const onlineCount = data.filter((c: any) => c.isOnline).length;
  const isLoading = !clientsList && !error;

  const handleKick = async (client: any) => {
    if (!client.rawSession || !client.rawSession['.id']) return;
    showConfirm(
      t('users.disconnectTitle'),
      t('users.disconnectConfirm').replace('{name}', client.name || (isRtl ? 'هذا المستخدم' : 'this user')),
      async () => {
        try {
          await removeActiveSessionAPI(client.rawSession['.id']);
          mutate();
          showAlert(t('users.disconnected'), t('users.disconnectedMsg'), 'success');
        } catch (error: any) { 
          showAlert(t('users.disconnectFailed'), error.message, 'error'); 
        }
      }
    );
  };

  const handleSetAsAP = async (client: any) => {
    // Detect model name from hostname
    let detectedModel = 'TP-Link EAP 225'; // Default
    const nameLower = (client.name || '').toLowerCase();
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
      detectedModel = client.name;
    }

    const comment = `AP: ${detectedModel}`;

    showConfirm(
      t('users.setApTitle'),
      t('users.setApConfirm').replace('{name}', client.name || (isRtl ? 'هذا الجهاز' : 'this device')),
      async () => {
        try {
          await addIpBindingAPI(client.mac, client.ip === 'N/A' ? '' : client.ip, comment, 'bypassed');
          showAlert(t('users.success'), t('users.setApSuccess'), 'success');
          mutate();
        } catch (error: any) {
          showAlert(t('users.setApFailed'), error.message || (isRtl ? 'تعذر حفظ الربط.' : 'Could not save IP binding.'), 'error');
        }
      }
    );
  };

  const handleRemoveAP = async (client: any) => {
    if (!client.bindingId) return;
    showConfirm(
      t('users.removeApTitle'),
      t('users.removeApConfirm').replace('{name}', client.name || (isRtl ? 'هذا الجهاز' : 'this device')),
      async () => {
        try {
          await removeIpBindingAPI(client.bindingId);
          showAlert(t('users.success'), t('users.removeApSuccess'), 'success');
          mutate();
        } catch (error: any) {
          showAlert(t('users.removeApFailed'), error.message || (isRtl ? 'تعذرت إزالة الربط.' : 'Could not remove binding.'), 'error');
        }
      }
    );
  };

  const filteredData = data.filter((item: any) => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.ip.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.profile.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderUserCard = (item: any) => (
    <div key={item.id} className={`user-card-compact ${!item.isOnline ? 'offline' : ''}`}>
      {/* Column 1: Icon & Status dot */}
      <div className="user-col-icon">
        {getDeviceIcon(item.name, item.comment || '', item.hasBypassBinding)}
        <div className="status-dot" style={{ 
          backgroundColor: item.isOnline ? ((item.sessionId || item.hasBypassBinding) ? '#22c55e' : '#eab308') : 'var(--text-muted)' 
        }} />
      </div>
  
      {/* Column 2: Name */}
      <div className="user-col-info">
        <span className="user-name" title={item.name} style={(!item.sessionId && !item.isAP) ? { whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' } : {}}>
          {item.name}
        </span>
      </div>

      {/* Badges Wrapper */}
      <div className="badges-wrapper user-badges-container">
        {item.isAP ? (
          <>
            <div className="badge-cell">
              <span style={{ 
                fontSize: '9px', 
                fontWeight: '700', 
                padding: '2px 6px', 
                borderRadius: '4px', 
                backgroundColor: 'rgba(168, 85, 247, 0.15)',
                color: '#a855f7',
                whiteSpace: 'nowrap'
              }}>
                {isRtl ? '[واي فاي] AP' : '[Wifi] AP'}
              </span>
            </div>
            {!item.hasBypassBinding && (
              <div className="badge-cell">
                <span style={{
                  fontSize: '8px',
                  fontWeight: '700',
                  padding: '1px 4px',
                  borderRadius: '3px',
                  backgroundColor: 'rgba(234, 179, 8, 0.12)',
                  color: '#eab308',
                  whiteSpace: 'nowrap',
                  textAlign: 'center'
                }}>
                  {t('users.unboundBadge')}
                </span>
              </div>
            )}
          </>
        ) : (!item.isOnline ? (
          <div className="badge-cell">
            <span className="badge-offline">{t('users.inactiveBadge')}</span>
          </div>
        ) : null)}

        {item.isOnline && item.sessionId ? (
          <div className="badge-cell">
            <span className="badge-profile">
              <Tag size={10} color="var(--text-muted)" />
              {item.profile}
            </span>
          </div>
        ) : null}
    
        {item.isOnline && item.sessionId && (
          <>
            <div className="badge-cell">
              {item.timeLeft ? (
                <span className={`badge-time ${item.timeLeft === 'Expired' ? 'expired' : 'active'}`}>
                  {item.timeLeft.includes('GB') || item.timeLeft.includes('MB') ? <Database size={10} /> : <Clock size={10} />}
                  {item.timeLeft}
                </span>
              ) : (
                <span className="badge-unlimited">{t('users.unlimitedBadge')}</span>
              )}
            </div>
            {item.usage ? (
              <div className="badge-cell">
                <span className="badge-traffic">{item.usage}</span>
              </div>
            ) : null}
          </>
        )}
      </div>
  
      {/* Column 6: Info Button */}
      <div className="user-col-action">
        <button 
          onClick={(e) => {
            e.stopPropagation();
            setSelectedClient(item);
          }}
          title={t('users.viewDetails')}
          className="info-btn"
        >
          <Info size={15} />
        </button>
      </div>
    </div>
  );

  const onlineUsers = filteredData.filter((item: any) => item.isOnline && !item.isAP && !!item.sessionId);
  const waitingUsers = filteredData.filter((item: any) => item.isOnline && !item.isAP && !item.sessionId);
  const apDevices = filteredData.filter((item: any) => item.isAP);
  const offlineUsers = filteredData.filter((item: any) => !item.isOnline && !item.isAP);

  if (!routerId) return null;

  if (isLoading && data.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <LoadingSpinner message={t('users.loadingNetworkUsers')} />
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          {t('users.headerTitle')}
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--foreground)' }}>
            <span style={{ color: '#22c55e' }}>{onlineCount} {t('users.online')}</span>
            <span style={{ color: 'var(--text-muted)' }}> / {data.length} {t('users.total')}</span>
          </span>
          <button onClick={() => mutate()} disabled={isLoading || isValidating} style={{ padding: '4px' }}>
            {(isLoading || isValidating) ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
          </button>
        </div>
      </div>

      {data.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--card-bg)', borderRadius: '10px', borderWidth: '1.2px', borderStyle: 'solid', borderColor: 'var(--glass-border)', padding: '0 10px', height: '38px', marginBottom: '16px' }}>
          <Search size={16} color="var(--text-muted)" style={{ marginInlineEnd: '6px' }} />
          <input 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('users.searchByNameIpProfile')}
            style={{ flex: 1, fontSize: '12px', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none', textAlign: isRtl ? 'right' : 'left' }}
          />
          {searchQuery.length > 0 && (
            <button onClick={() => setSearchQuery('')} style={{ display: 'flex' }}>
              <XCircle size={16} color="var(--text-muted)" />
            </button>
          )}
        </div>
      )}

      {filteredData.length === 0 && !isLoading ? (
        <div style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: '40px', marginTop: '40px', display: 'flex', flexDirection: 'column' }}>
          <Users size={44} color="var(--text-muted)" />
          <p style={{ marginTop: '12px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13px' }}>
            {searchQuery ? t('users.noMatchingClients') : t('users.noClientsFound')}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Section 1: Online Users */}
          {onlineUsers.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', paddingLeft: '4px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {t('users.sectionOnline')} ({onlineUsers.length})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {onlineUsers.map(renderUserCard)}
              </div>
            </div>
          )}

          {/* Section 2: Waiting (Not Authenticated) Users */}
          {waitingUsers.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', paddingLeft: '4px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#eab308' }} />
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {t('users.sectionWaiting')} ({waitingUsers.length})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {waitingUsers.map(renderUserCard)}
              </div>
            </div>
          )}

          {/* Section 3: Access Points (APs) */}
          {apDevices.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', paddingLeft: '4px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#c084fc' }} />
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {t('users.sectionAPs')} ({apDevices.length})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {apDevices.map(renderUserCard)}
              </div>
            </div>
          )}

          {/* Section 4: Offline Users */}
          {offlineUsers.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', paddingLeft: '4px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--text-muted)', opacity: 0.6 }} />
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {t('users.sectionOffline')} ({offlineUsers.length})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {offlineUsers.map(renderUserCard)}
              </div>
            </div>
          )}
        </div>
      )}
 
      {/* Client Details Modal */}
      {selectedClient && (
        <div className="modal-overlay" onClick={() => setSelectedClient(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{t('users.modalTitle')}</h3>
              <button className="modal-close-btn" onClick={() => setSelectedClient(null)}>×</button>
            </div>
            
            <div className="modal-body">
              <div className="detail-row">
                <span className="detail-label">{t('users.deviceName')}</span>
                <span className="detail-value font-semibold">{selectedClient.name}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{t('users.ipAddress')}</span>
                <span className="detail-value monospace">{selectedClient.ip}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{t('users.macAddress')}</span>
                <span className="detail-value monospace">{selectedClient.mac}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">{t('users.networkProfile')}</span>
                <span className="detail-value">
                  <span className="badge-profile">
                    <Tag size={10} color="var(--text-muted)" />
                    {selectedClient.profile}
                  </span>
                </span>
              </div>
              
              {selectedClient.isAP && (
                <div className="detail-row">
                  <span className="detail-label">{t('users.apStatus')}</span>
                  <span className="detail-value">
                    {selectedClient.hasBypassBinding ? (
                      <span style={{ color: '#22c55e', fontWeight: '600' }}>{t('users.bypassed')}</span>
                    ) : (
                      <span style={{ color: '#eab308', fontWeight: '600' }}>{t('users.notBypassed')}</span>
                    )}
                  </span>
                </div>
              )}

              {selectedClient.isOnline && !selectedClient.isAP && (
                <>
                  <div className="detail-row">
                    <span className="detail-label">{t('users.voucherCode')}</span>
                    <span className="detail-value">
                      {selectedClient.voucherCode ? (
                        <span className="badge-voucher">
                          <Ticket size={10} color="var(--primary)" />
                          {selectedClient.voucherCode}
                        </span>
                      ) : (
                        <span className="no-voucher">{t('users.none')}</span>
                      )}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">
                      {selectedClient.timeLeft?.includes('GB') || selectedClient.timeLeft?.includes('MB') ? t('users.remainingData') : t('users.remainingTime')}
                    </span>
                    <span className="detail-value">
                      {selectedClient.timeLeft ? (
                        <span className={`badge-time ${selectedClient.timeLeft === 'Expired' ? 'expired' : 'active'}`}>
                          {selectedClient.timeLeft.includes('GB') || selectedClient.timeLeft.includes('MB') ? <Database size={10} /> : <Clock size={10} />}
                          {selectedClient.timeLeft}
                        </span>
                      ) : (
                        <span className="badge-unlimited">{t('users.unlimitedBadge')}</span>
                      )}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">{t('users.uptime')}</span>
                    <span className="detail-value">{selectedClient.session || '—'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">{t('users.usedTraffic')}</span>
                    <span className="detail-value monospace">{selectedClient.usage}</span>
                  </div>
                </>
              )}
            </div>
            
            <div className="modal-footer" style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', width: '100%' }}>
              {selectedClient.isOnline && selectedClient.rawSession && (
                <button
                  className="modal-action-btn kick"
                  onClick={() => {
                    handleKick(selectedClient);
                    setSelectedClient(null);
                  }}
                >
                  <XCircle size={15} />
                  {t('users.disconnectClient')}
                </button>
              )}
              {selectedClient.hasBypassBinding && selectedClient.bindingId ? (
                <button
                  className="modal-action-btn kick"
                  style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                  onClick={() => {
                    handleRemoveAP(selectedClient);
                    setSelectedClient(null);
                  }}
                >
                  <XCircle size={15} />
                  {t('users.removeApBypass')}
                </button>
              ) : (
                <button
                  className="modal-action-btn primary"
                  onClick={() => {
                    handleSetAsAP(selectedClient);
                    setSelectedClient(null);
                  }}
                >
                  <Wifi size={15} />
                  {selectedClient.isAP ? t('users.bypassAp') : t('users.setAsAp')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
