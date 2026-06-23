"use client";
 
import React, { useState, useEffect, useCallback } from 'react';
import { removeActiveSessionAPI, formatUptimeAPI, fetchNetworkClientsAPI, fetchIpBindingsAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Smartphone, Tablet, Laptop, Users, XCircle, Ticket, Clock, Tag, Wifi, Info, AlertTriangle, CheckCircle } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';
 
export default function UsersPage() {
  const { showAlert, showConfirm } = useModal();
  const [data, setData] = useState<any[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any | null>(null);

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
    if (isBypassed && isAPName) {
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

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsLoading(true);
    try {
      const [clients, bindings] = await Promise.all([
        fetchNetworkClientsAPI(),
        fetchIpBindingsAPI().catch(() => [])
      ]);

      const bypassedBindings = bindings.filter((b: any) => b.type === 'bypassed');
      const bypassedMacs = new Set(
        bypassedBindings.map((b: any) => (b['mac-address'] || '').toLowerCase())
      );

      const unifiedClients = clients.map((c: any) => {
        const mac = c.macAddress || c.mac;
        const macLower = (mac || '').toLowerCase();
        const binding = bypassedBindings.find((b: any) => (b['mac-address'] || '').toLowerCase() === macLower);
        const isAP = !!binding;
        const comment = binding ? (binding.comment || '') : '';
        return {
          id: c.id,
          sessionId: c.sessionId,
          name: c.name,
          ip: c.ipAddress || 'N/A',
          mac: mac,
          isOnline: c.isOnline,
          isAP,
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
        if (c.isAP) return false;
        if (!c.ip || c.ip === 'N/A') return true;
        if (seen.has(c.ip)) return false;
        seen.add(c.ip);
        return true;
      });

      deduplicatedClients.sort((a: any, b: any) => {
        // 1. Online vs Offline
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        
        // 2. Both are online: Voucher/Custom Profile vs default profile vs AP
        if (a.isOnline) {
          // Put APs at the bottom of the online section
          if (a.isAP !== b.isAP) return a.isAP ? 1 : -1;

          // Put default profiles down below custom profiles/vouchers
          const aHasVoucher = !!a.voucherCode && a.profile !== 'default';
          const bHasVoucher = !!b.voucherCode && b.profile !== 'default';
          if (aHasVoucher !== bHasVoucher) return aHasVoucher ? -1 : 1;
        }
        
        // 3. Alphabetical fallback
        return a.name.localeCompare(b.name);
      });

      setData(deduplicatedClients);
      setOnlineCount(deduplicatedClients.filter((c: any) => c.isOnline && !c.isAP && !!c.sessionId).length);
    } catch (error) {
      console.error("Error loading users data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
    const interval = setInterval(() => loadData(true), 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  const handleKick = async (client: any) => {
    if (!client.rawSession || !client.rawSession['.id']) return;
    showConfirm(
      'Disconnect User',
      `Are you sure you want to disconnect ${client.name || 'this user'}?`,
      async () => {
        try {
          await removeActiveSessionAPI(client.rawSession['.id']);
          loadData();
          showAlert('Disconnected', 'User disconnected successfully.', 'success');
        } catch (error: any) { 
          showAlert('Disconnect Failed', error.message, 'error'); 
        }
      }
    );
  };

  const filteredData = data.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.ip.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.profile.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderUserCard = (item: any) => (
    <div key={item.id} className={`user-card-compact ${!item.isOnline ? 'offline' : ''}`}>
      {/* Column 1: Icon & Status dot */}
      <div className="user-col-icon">
        {getDeviceIcon(item.name, item.comment || '', item.isAP)}
        <div className="status-dot" style={{ 
          backgroundColor: item.isOnline ? ((item.sessionId || item.isAP) ? '#22c55e' : '#eab308') : 'var(--text-muted)' 
        }} />
      </div>
  
      {/* Column 2: Name */}
      <div className="user-col-info">
        <span className="user-name" title={item.name} style={(!item.sessionId && !item.isAP) ? { whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' } : {}}>
          {item.name}
        </span>
      </div>
  
      {/* Column 4: Profile */}
      <div className="user-col-profile">
        {item.isOnline && item.sessionId ? (
          <span className="badge-profile">
            <Tag size={10} color="var(--text-muted)" />
            {item.profile}
          </span>
        ) : null}
      </div>
  
      {/* Column 5: Time Left / Usage */}
      <div className="user-col-time">
        {item.isOnline && item.sessionId && (
          <>
            {item.timeLeft ? (
              <span className={`badge-time ${item.timeLeft === 'Expired' ? 'expired' : 'active'}`}>
                <Clock size={10} />
                {item.timeLeft}
              </span>
            ) : (
              <span className="badge-unlimited">Unlimited</span>
            )}
            <span className="badge-traffic" title="Total Used Traffic (Upload + Download)">
              ↓↑ {item.usage}
            </span>
          </>
        )}
      </div>
  
      {/* Column 6: Info Button */}
      <div className="user-col-action">
        {item.isOnline && !item.isAP && !item.sessionId && (
          <AlertTriangle size={15} color="#eab308" />
        )}
        {item.isAP && (
          <CheckCircle size={15} color="#22c55e" />
        )}
        {!item.isOnline && (
          <XCircle size={15} color="var(--text-muted)" style={{ opacity: 0.6 }} />
        )}
        <button 
          onClick={(e) => {
            e.stopPropagation();
            setSelectedClient(item);
          }}
          title="View Client Details"
          className="info-btn"
        >
          <Info size={15} />
        </button>
      </div>
    </div>
  );

  const onlineUsers = filteredData.filter(item => item.isOnline && !item.isAP && !!item.sessionId);
  const waitingUsers = filteredData.filter(item => item.isOnline && !item.isAP && !item.sessionId);
  const offlineUsers = filteredData.filter(item => !item.isOnline && !item.isAP);

  return (
    <div style={{ position: 'relative', padding: '16px', paddingBottom: '24px' }}>
      {isLoading && <LoadingSpinner overlay message="Loading network users..." />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', margin: 0 }}>
          Connected Users
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--foreground)' }}>
            <span style={{ color: '#22c55e' }}>{onlineCount} online</span>
            <span style={{ color: 'var(--text-muted)' }}> / {data.length} total</span>
          </span>
          <button onClick={() => loadData(false)} disabled={isLoading} style={{ padding: '4px' }}>
            {isLoading ? <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderColor: 'var(--primary) transparent transparent transparent' }} /> : <RefreshCcw size={16} color="var(--primary)" />}
          </button>
        </div>
      </div>

      {data.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--card-bg)', borderRadius: '10px', borderWidth: '1.2px', borderStyle: 'solid', borderColor: 'var(--glass-border)', padding: '0 10px', height: '38px', marginBottom: '16px' }}>
          <Search size={16} color="var(--text-muted)" style={{ marginRight: '6px' }} />
          <input 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, IP, or profile..."
            style={{ flex: 1, fontSize: '12px', color: 'var(--foreground)', background: 'transparent', border: 'none', outline: 'none' }}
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
            {searchQuery ? 'No matching clients found' : 'No clients found'}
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
                  Online Users ({onlineUsers.length})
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
                  Waiting (Not Authenticated) ({waitingUsers.length})
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {waitingUsers.map(renderUserCard)}
              </div>
            </div>
          )}



          {/* Section 4: Offline Users */}
          {offlineUsers.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', paddingLeft: '4px' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--text-muted)', opacity: 0.6 }} />
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Offline Users ({offlineUsers.length})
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
              <h3 className="modal-title">Client Details</h3>
              <button className="modal-close-btn" onClick={() => setSelectedClient(null)}>×</button>
            </div>
            
            <div className="modal-body">
              <div className="detail-row">
                <span className="detail-label">Device Name:</span>
                <span className="detail-value font-semibold">{selectedClient.name}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">IP Address:</span>
                <span className="detail-value monospace">{selectedClient.ip}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">MAC Address:</span>
                <span className="detail-value monospace">{selectedClient.mac}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Network Profile:</span>
                <span className="detail-value">
                  <span className="badge-profile">
                    <Tag size={10} color="var(--text-muted)" />
                    {selectedClient.profile}
                  </span>
                </span>
              </div>
              
              {selectedClient.isOnline && (
                <>
                  <div className="detail-row">
                    <span className="detail-label">Voucher Code:</span>
                    <span className="detail-value">
                      {selectedClient.voucherCode ? (
                        <span className="badge-voucher">
                          <Ticket size={10} color="var(--primary)" />
                          {selectedClient.voucherCode}
                        </span>
                      ) : (
                        <span className="no-voucher">None</span>
                      )}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Remaining Time:</span>
                    <span className="detail-value">
                      {selectedClient.timeLeft ? (
                        <span className={`badge-time ${selectedClient.timeLeft === 'Expired' ? 'expired' : 'active'}`}>
                          <Clock size={10} />
                          {selectedClient.timeLeft}
                        </span>
                      ) : (
                        <span className="badge-unlimited">Unlimited</span>
                      )}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Uptime:</span>
                    <span className="detail-value">{selectedClient.session || '—'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Used Traffic:</span>
                    <span className="detail-value monospace">{selectedClient.usage}</span>
                  </div>
                </>
              )}
            </div>
            
            {selectedClient.isOnline && selectedClient.rawSession && (
              <div className="modal-footer">
                <button
                  className="modal-action-btn kick"
                  onClick={() => {
                    handleKick(selectedClient);
                    setSelectedClient(null);
                  }}
                >
                  <XCircle size={15} />
                  Disconnect Client
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
