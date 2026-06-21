"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { removeActiveSessionAPI, formatUptimeAPI, fetchNetworkClientsAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { RefreshCcw, Search, Smartphone, Tablet, Laptop, Users, XCircle } from 'lucide-react';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function UsersPage() {
  const { showAlert, showConfirm } = useModal();
  const [data, setData] = useState<any[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const formatBytes = (bytes: string | number) => {
    const b = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;
    if (isNaN(b) || b === 0) return '0 MB';
    if (b >= 1024 * 1024 * 1024) return (b / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
    return Math.floor(b / (1024 * 1024)) + ' MB';
  };

  const getDeviceIcon = (deviceName: string) => {
    const name = (deviceName || '').toLowerCase();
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
      const clients = await fetchNetworkClientsAPI();

      const unifiedClients = clients.map((c: any) => ({
        id: c.id,
        sessionId: c.sessionId,
        name: c.name,
        ip: c.ipAddress || 'N/A',
        mac: c.macAddress,
        isOnline: c.isOnline,
        usage: c.isOnline ? formatBytes(c.bytesOut) : '—',
        session: c.isOnline ? formatUptimeAPI(c.uptime) : '—',
        rawSession: c.sessionId ? { '.id': c.sessionId } : null,
        profile: c.profile || 'default',
        timeLeft: c.timeLeft || '',
        voucherCode: c.voucherCode || ''
      }));

      const seen = new Set<string>();
      const deduplicatedClients = unifiedClients.filter((c: any) => {
        if (!c.ip || c.ip === 'N/A') return true;
        if (seen.has(c.ip)) return false;
        seen.add(c.ip);
        return true;
      });

      deduplicatedClients.sort((a: any, b: any) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

      setData(deduplicatedClients);
      setOnlineCount(deduplicatedClients.filter((c: any) => c.isOnline).length);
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
        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--card-bg)', borderRadius: '10px', borderWidth: '1.2px', borderStyle: 'solid', borderColor: 'var(--glass-border)', padding: '0 10px', height: '38px', marginBottom: '12px' }}>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filteredData.map(item => (
            <div
              key={item.id}
              onClick={() => item.isOnline && handleKick(item)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                borderRadius: '10px',
                backgroundColor: 'var(--card-bg)',
                padding: '10px 12px',
                borderWidth: '1.2px',
                borderStyle: 'solid',
                borderColor: 'var(--glass-border)',
                cursor: item.isOnline ? 'pointer' : 'default',
              }}
            >
              <div style={{ width: '34px', height: '34px', borderRadius: '8px', backgroundColor: 'var(--secondary)', alignItems: 'center', justifyContent: 'center', position: 'relative', display: 'flex' }}>
                {getDeviceIcon(item.name)}
                <div style={{ position: 'absolute', top: '-1.5px', right: '-1.5px', width: '9px', height: '9px', borderRadius: '4.5px', borderWidth: '1.5px', borderStyle: 'solid', borderColor: 'var(--card-bg)', backgroundColor: item.isOnline ? '#22c55e' : 'var(--text-muted)' }} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                <div style={{ fontFamily: 'monospace', fontSize: '10px', marginTop: '1.5px', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                  {item.voucherCode ? (
                    <>
                      <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{item.voucherCode}</span>
                      {item.timeLeft && (
                        <>
                          <span style={{ color: 'var(--text-muted)' }}>•</span>
                          <span 
                            style={{ 
                              fontWeight: '700', 
                              padding: '1px 5px', 
                              borderRadius: '4px', 
                              backgroundColor: item.timeLeft === 'Expired' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(59, 130, 246, 0.15)', 
                              color: item.timeLeft === 'Expired' ? '#ef4444' : '#60a5fa',
                            }}
                          >
                            {item.timeLeft === 'Expired' ? 'Expired' : `${item.timeLeft} left`}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>{item.ip}</span>
                  )}
                </div>
              </div>

              <div style={{ alignItems: 'flex-end', minWidth: '70px', display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--foreground)' }}>{item.usage}</span>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '1px' }}>{item.session}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
