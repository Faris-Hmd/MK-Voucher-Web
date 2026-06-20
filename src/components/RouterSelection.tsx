"use client";

import React, { useState, useEffect } from 'react';
import { RouterConfig } from '@/store';
import { executeRouterScriptAPI } from '@/api';
import { 
  Server, Wifi, ChevronRight, Plus, Trash2, Edit3, 
  ArrowLeft, Copy, Check, Info, AlertTriangle, ShieldCheck 
} from 'lucide-react';

interface RouterSelectionProps {
  savedRouters: RouterConfig[];
  wsStatuses: any[];
  onConnectRouter: (router: RouterConfig, useVpn: boolean) => Promise<boolean>;
  onUpdateSavedRouters: (updated: RouterConfig[]) => void;
}

type SelectionView = 'list' | 'add' | 'edit';

export default function RouterSelection({ 
  savedRouters, 
  wsStatuses, 
  onConnectRouter,
  onUpdateSavedRouters 
}: RouterSelectionProps) {
  const [currentView, setCurrentView] = useState<SelectionView>('list');
  const [editingRouterId, setEditingRouterId] = useState<string | null>(null);
  
  // Form states
  const [deviceName, setDeviceName] = useState('');
  const [ip, setIp] = useState('192.168.88.1');
  const [wifiName, setWifiName] = useState('');
  const [routerModel, setRouterModel] = useState<'hap-ax2' | 'l009' | 'other'>('hap-ax2');
  const [user, setUser] = useState('admin');
  const [pass, setPass] = useState('');
  
  // Loading & status states
  const [isLoading, setIsLoading] = useState(false);
  const [zeroTouchStatus, setZeroTouchStatus] = useState('');
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [generatedScript, setGeneratedScript] = useState('');
  const [copied, setCopied] = useState(false);

  const getRouterImage = (router: RouterConfig) => {
    const nameLower = (router.name || '').toLowerCase();
    const modelLower = (router.model || '').toLowerCase();
    
    if (nameLower.includes('hap ax2') || nameLower.includes('hap-ax2') || nameLower.includes('hap_ax2') || modelLower.includes('hap-ax2') || modelLower.includes('hap ax2') || modelLower.includes('hap_ax2')) {
      return '/hap-ax2.png';
    }
    if (nameLower.includes('l009') || modelLower.includes('l009')) {
      return '/l009.png';
    }
    return null;
  };

  const handleConnect = async (router: RouterConfig) => {
    setIsLoading(true);
    // Connect using VPN if it's a cloud-managed router, otherwise direct local IP
    const success = await onConnectRouter(router, !!router.isCloudManaged);
    setIsLoading(false);
    if (!success) {
      alert('Failed to connect to router. Check your network or credentials.');
    }
  };

  const handleOpenAdd = () => {
    setEditingRouterId(null);
    setDeviceName('');
    setIp('192.168.88.1');
    setWifiName('');
    setRouterModel('hap-ax2');
    setUser('admin');
    setPass('');
    setCurrentView('add');
  };

  const handleOpenEdit = (router: RouterConfig, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent trigger connecting flow
    setEditingRouterId(router.id || null);
    setDeviceName(router.name || '');
    setIp(router.ip || '192.168.88.1');
    setWifiName(router.wifiName || '');
    setRouterModel((router.model as any) || 'other');
    setUser(router.user || 'admin');
    setPass(router.pass || '');
    setCurrentView('edit');
  };

  const handleDeleteRouter = async (routerId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this router configuration?')) return;
    const updated = savedRouters.filter(r => r.id !== routerId);
    onUpdateSavedRouters(updated);
  };

  const getVpsIp = () => {
    const storedUrl = localStorage.getItem('@server_url') || '/api/vps';
    if (storedUrl.startsWith('/')) {
      return window.location.hostname;
    }
    return storedUrl.replace(/^https?:\/\//, '').split(':')[0].split('/')[0];
  };

  // Local Save
  const handleSaveLocally = () => {
    if (!deviceName && !wifiName) {
      alert('Please enter a Device Label or Wi-Fi SSID.');
      return;
    }
    if (!ip) {
      alert('Please enter the Local IP/Gateway address.');
      return;
    }

    const routerId = editingRouterId || `local_${Date.now()}`;
    const newConfig: RouterConfig = {
      id: routerId,
      name: deviceName || wifiName || ip,
      ip: ip.trim(),
      user: user.trim(),
      pass,
      wifiName: wifiName.trim(),
      model: routerModel,
      isCloudManaged: false,
    };

    let updatedList: RouterConfig[];
    if (editingRouterId) {
      updatedList = savedRouters.map(r => r.id === editingRouterId ? newConfig : r);
    } else {
      updatedList = [newConfig, ...savedRouters];
    }

    onUpdateSavedRouters(updatedList);
    setCurrentView('list');
  };

  // Generate Cloud VPN Script (Server-side)
  const generateCloudScript = async (): Promise<{ script: string; router: any } | null> => {
    const routerId = editingRouterId || `cloud_${Date.now()}`;
    const serverUrl = localStorage.getItem('@server_url') || '/api/vps';
    const vpsPublicIp = getVpsIp();

    const targetUrl = serverUrl.startsWith('/') ? `${serverUrl}/api/routers/generate-script` : `${serverUrl}/api/routers/generate-script`;
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: routerId,
        name: deviceName || 'New Router',
        model: routerModel,
        wifiName: wifiName,
        user: user,
        pass: pass,
        vpsPublicIp: vpsPublicIp,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to communicate with script generator.');
    }

    return await res.json();
  };

  // Auto-Provision via REST
  const handleAutoProvisionVPN = async () => {
    if (!ip || !user) {
      alert('Please fill out the Local IP and Administrator credentials.');
      return;
    }

    setIsLoading(true);
    setZeroTouchStatus('Step 1/3: Generating WireGuard configuration...');
    try {
      const data = await generateCloudScript();
      if (!data) throw new Error('No script data returned.');

      setZeroTouchStatus('Step 2/3: Setting temporary credentials...');
      const tempConfig: RouterConfig = { ip, user, pass };
      if (typeof window !== 'undefined') {
        localStorage.setItem('@router_config', JSON.stringify(tempConfig));
      }

      setZeroTouchStatus('Step 3/3: Pushing script via local REST...');
      await executeRouterScriptAPI(data.script);

      // Successfully provisioned! Add the cloud-managed profile
      const completeConfig: RouterConfig = {
        id: data.router.id,
        name: data.router.name,
        ip: ip.trim(),
        user: data.router.user,
        pass: data.router.pass,
        wifiName: data.router.wifiName,
        vpnIp: data.router.vpnIp,
        isCloudManaged: true,
        model: data.router.model,
      };

      const updated = [completeConfig, ...savedRouters.filter(r => r.id !== completeConfig.id)];
      onUpdateSavedRouters(updated);

      alert('Auto-VPN setup completed successfully! Router is now cloud-linked.');
      setCurrentView('list');
    } catch (e: any) {
      console.error(e);
      alert(`Auto-provisioning failed: ${e.message || 'REST connection timed out'}.\n\nFallback: Try using the "Generate Terminal Script" method.`);
    } finally {
      setIsLoading(false);
      setZeroTouchStatus('');
    }
  };

  // Show Terminal Script Modal
  const handleGenerateScriptModal = async () => {
    setIsLoading(true);
    try {
      const data = await generateCloudScript();
      if (data) {
        setGeneratedScript(data.script);
        setShowScriptModal(true);
      }
    } catch (e: any) {
      alert(`Failed to generate terminal script: ${e.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const copyScript = () => {
    navigator.clipboard.writeText(generatedScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ padding: '20px', minHeight: '100vh', backgroundColor: 'var(--background)', color: 'var(--foreground)' }}>
      {/* List View */}
      {currentView === 'list' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div>
              <h2 style={{ fontSize: '24px', fontWeight: '700', margin: 0 }}>Active Gateways</h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0' }}>Manage local and cloud router configurations</p>
            </div>
            <button 
              className="btn-primary" 
              style={{ padding: '8px 14px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={handleOpenAdd}
            >
              <Plus size={16} /> Add Router
            </button>
          </div>

          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '15px' }}>
              <div className="spinner" style={{ width: '32px', height: '32px', borderRadius: '50%', border: '3px solid var(--primary)', borderTopColor: 'transparent' }}></div>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>{zeroTouchStatus || 'Loading gateways...'}</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {savedRouters.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)', border: '1px dashed var(--glass-border)', borderRadius: '16px' }}>
                  <Server size={32} style={{ marginBottom: '12px', opacity: 0.5 }} />
                  <p style={{ fontSize: '15px', fontWeight: '600', margin: '0 0 4px' }}>No routers added yet</p>
                  <p style={{ fontSize: '12px', margin: 0 }}>Click the "Add Router" button to get started.</p>
                </div>
              ) : (
                savedRouters.map(router => {
                  const wsStatus = wsStatuses.find(s => s.id === router.id);
                  const isOnline = wsStatus?.status === 'online';
                  const routerImg = getRouterImage(router);
                  return (
                    <div 
                      key={router.id} 
                      className="glass-card" 
                      style={{ 
                        cursor: 'pointer', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between',
                        gap: '15px',
                        transition: 'transform 0.2s, border-color 0.2s',
                      }}
                      onClick={() => handleConnect(router)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flex: 1 }}>
                        <div style={{ 
                          width: '46px', 
                          height: '46px', 
                          borderRadius: '12px', 
                          backgroundColor: 'var(--secondary)', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          overflow: 'hidden',
                          border: '1px solid var(--glass-border)'
                        }}>
                          {routerImg ? (
                            <img src={routerImg} alt="Router" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <Server size={22} color="var(--primary)" />
                          )}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700' }}>
                              {router.name || router.ip || 'Unnamed Router'}
                            </h3>
                            {router.isCloudManaged ? (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>Cloud VPN</span>
                            ) : (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(107, 114, 128, 0.15)', color: 'var(--text-muted)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>Local</span>
                            )}
                            {isOnline ? (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>Online</span>
                            ) : (
                              <span style={{ fontSize: '10px', backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>Offline</span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Wifi size={12} /> {router.isCloudManaged ? router.vpnIp : router.ip}
                            </span>
                            {router.wifiName && (
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                 • SSID: {router.wifiName}
                              </span>
                            )}
                          </div>
                          
                          {isOnline && wsStatus && wsStatus.cpuLoad !== undefined && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '11px', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                              <span style={{ backgroundColor: 'var(--secondary)', border: '1px solid var(--glass-border)', padding: '2px 6px', borderRadius: '4px' }}>CPU: {wsStatus.cpuLoad}%</span>
                              {wsStatus.totalMemory && wsStatus.freeMemory && (
                                <span style={{ backgroundColor: 'var(--secondary)', border: '1px solid var(--glass-border)', padding: '2px 6px', borderRadius: '4px' }}>
                                  RAM: {Math.round(((wsStatus.totalMemory - wsStatus.freeMemory) / wsStatus.totalMemory) * 100)}%
                                </span>
                              )}
                              {wsStatus.uptime && (
                                <span style={{ backgroundColor: 'var(--secondary)', border: '1px solid var(--glass-border)', padding: '2px 6px', borderRadius: '4px' }}>Up: {wsStatus.uptime.replace(/[0-9]+s/g, '') || '< 1m'}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <button 
                          style={{ padding: '8px', color: 'var(--text-muted)', transition: 'color 0.2s' }}
                          onClick={(e) => handleOpenEdit(router, e)}
                        >
                          <Edit3 size={18} />
                        </button>
                        <button 
                          style={{ padding: '8px', color: '#ef4444', transition: 'color 0.2s' }}
                          onClick={(e) => handleDeleteRouter(router.id!, e)}
                        >
                          <Trash2 size={18} />
                        </button>
                        <ChevronRight size={20} color="var(--text-muted)" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      )}

      {/* Form View (Add/Edit) */}
      {(currentView === 'add' || currentView === 'edit') && (
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
            <button 
              style={{ color: 'var(--text-muted)' }} 
              onClick={() => setCurrentView('list')}
            >
              <ArrowLeft size={20} />
            </button>
            <h2 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>
              {currentView === 'add' ? 'Register New Router' : 'Edit Router Configuration'}
            </h2>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label className="label">Device Label / Profile Name</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="e.g. Living Room AP" 
                value={deviceName}
                onChange={e => setDeviceName(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <div>
                <label className="label">Local IP / Gateway</label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. 192.168.88.1" 
                  value={ip}
                  onChange={e => setIp(e.target.value)}
                />
              </div>
              <div>
                <label className="label">SSID (Wi-Fi Name)</label>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder="e.g. Abdo Wifi" 
                  value={wifiName}
                  onChange={e => setWifiName(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label">Hardware Model</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                {(['hap-ax2', 'l009', 'other'] as const).map(model => (
                  <button
                    key={model}
                    type="button"
                    style={{
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid var(--glass-border)',
                      backgroundColor: routerModel === model ? 'var(--primary)' : 'var(--secondary)',
                      color: '#fff',
                      fontSize: '13px',
                      fontWeight: '600',
                      textTransform: 'uppercase',
                    }}
                    onClick={() => setRouterModel(model)}
                  >
                    {model}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <div>
                <label className="label">Admin Username</label>
                <input 
                  type="text" 
                  className="input-field" 
                  value={user}
                  onChange={e => setUser(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Admin Password</label>
                <input 
                  type="password" 
                  className="input-field" 
                  placeholder="Leave empty if none"
                  value={pass}
                  onChange={e => setPass(e.target.value)}
                />
              </div>
            </div>

            {/* Quick Actions Panel */}
            <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button 
                className="btn-primary" 
                style={{ width: '100%', gap: '8px' }}
                onClick={handleSaveLocally}
              >
                Save Locally
              </button>

              <button 
                className="btn-primary" 
                style={{ 
                  width: '100%', 
                  backgroundColor: 'var(--accent)',
                  gap: '8px'
                }}
                disabled={isLoading}
                onClick={handleAutoProvisionVPN}
              >
                {isLoading ? 'Configuring Tunnel...' : 'Auto-Provision Cloud VPN (REST)'}
              </button>

              <button 
                style={{ 
                  width: '100%', 
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontWeight: '600',
                  fontSize: '14px',
                  textAlign: 'center',
                }}
                onClick={handleGenerateScriptModal}
              >
                Generate RouterOS Script (Terminal CLI)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Script Copy Modal */}
      {showScriptModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '20px',
          zIndex: 9999,
          backdropFilter: 'blur(5px)',
        }}>
          <div className="glass-card" style={{
            width: '100%',
            maxWidth: '650px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            gap: '15px',
            backgroundColor: '#16161a',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={20} /> RouterOS Setup Script
              </h3>
              <button 
                style={{ color: 'var(--text-muted)', fontSize: '20px', fontWeight: '700' }}
                onClick={() => setShowScriptModal(false)}
              >
                &times;
              </button>
            </div>

            <div style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', padding: '10px 12px', borderRadius: '8px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '12px', color: '#ef4444', lineHeight: 1.4 }}>
                <strong>Important:</strong> Copy the script, open WinBox Terminal or SSH into your MikroTik router, and paste it. This will configure the WireGuard tunnel and management ports automatically.
              </div>
            </div>

            <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <textarea
                readOnly
                value={generatedScript}
                style={{
                  width: '100%',
                  flex: 1,
                  fontFamily: 'Courier New, monospace',
                  fontSize: '11px',
                  backgroundColor: '#0c0c0e',
                  border: '1px solid var(--glass-border)',
                  color: '#22c55e',
                  padding: '12px',
                  borderRadius: '8px',
                  resize: 'none',
                  outline: 'none',
                  whiteSpace: 'pre',
                  overflowY: 'auto',
                }}
              />
              <button
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  backgroundColor: copied ? 'var(--accent)' : 'var(--primary)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: '600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
                }}
                onClick={copyScript}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                className="btn-primary" 
                style={{ padding: '8px 20px', borderRadius: '8px', backgroundColor: 'var(--secondary)', color: 'var(--foreground)' }}
                onClick={() => setShowScriptModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
