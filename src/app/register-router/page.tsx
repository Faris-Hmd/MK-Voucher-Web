"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Cpu, ShieldCheck, AlertTriangle, Copy, Check, Terminal } from 'lucide-react';
import { generateCloudScriptAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { auth } from '@/lib/firebase';


export default function RegisterRouterPage() {
  const router = useRouter();
  const { showAlert } = useModal();
  const [isLoading, setIsLoading] = useState(false);

  const [deviceName, setDeviceName] = useState('');
  const [wifiName, setWifiName] = useState('');
  const [routerModel, setRouterModel] = useState<'hap-ax2' | 'l009' | 'hap-lite' | 'hap-ac2' | 'hap-ax3' | 'hap-ac3' | 'hap-ax-lite' | 'chr' | 'other'>('hap-ax2');
  const [user, setUser] = useState('admin');
  const [pass, setPass] = useState('');
  const [supportName, setSupportName] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [ownersList, setOwnersList] = useState('');

  useEffect(() => {
    if (auth.currentUser?.email && !ownersList) {
      setOwnersList(auth.currentUser.email);
    }
  }, [auth.currentUser?.email]);

  // Script display state
  const [generatedScript, setGeneratedScript] = useState('');
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [copied, setCopied] = useState(false);


  const handleGenerateScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceName) {
      showAlert('Required Field', 'Please fill out the Device Label.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const routerId = `cloud_${Date.now()}`;
      const ownersArray = ownersList
        .split(',')
        .map(e => e.trim())
        .filter(Boolean);

      const data = await generateCloudScriptAPI({
        id: routerId,
        name: deviceName,
        model: routerModel,
        wifiName: wifiName || 'Mikrotik WIFI',
        user: user,
        pass: pass,
        supportName: supportName || '',
        supportPhone: supportPhone || '',
        owners: ownersArray,
      });
      if (data && data.script) {
        setGeneratedScript(data.script);
        setShowScriptModal(true);
      } else {
        throw new Error('No script content returned from server.');
      }
    } catch (e: any) {
      console.error(e);
      showAlert('Generation Failed', `Failed to generate terminal script: ${e.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const copyScript = () => {
    const handleCopySuccess = () => {
      setCopied(true);
      setTimeout(() => {
        showAlert('Copied', 'Script copied to clipboard! Returning to active gateways list.', 'success');
        router.push('/');
      }, 300);
    };

    const fallbackCopy = (text: string) => {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.top = '0';
      textArea.style.left = '0';
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        const successful = document.execCommand('copy');
        if (successful) {
          handleCopySuccess();
        } else {
          showAlert('Copy Failed', 'Failed to copy script automatically. Please copy the text manually.', 'warning');
        }
      } catch (err) {
        showAlert('Copy Failed', 'Failed to copy script automatically. Please copy the text manually.', 'warning');
      }
      document.body.removeChild(textArea);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(generatedScript)
        .then(() => handleCopySuccess())
        .catch(() => fallbackCopy(generatedScript));
    } else {
      fallbackCopy(generatedScript);
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '24px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button
          onClick={() => router.push('/')}
          style={{
            backgroundColor: 'var(--card-bg)',
            border: '1.2px solid var(--glass-border)',
            borderRadius: '10px',
            width: '40px',
            height: '40px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            cursor: 'pointer',
            color: 'var(--text-muted)'
          }}
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: '800', margin: 0, color: 'var(--foreground)', letterSpacing: '-0.4px' }}>
            Register New Router
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Create a cloud management profile & generate a connection script
          </p>
        </div>
      </div>

      <form onSubmit={handleGenerateScript} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '18px', padding: '20px' }}>
        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Device Label / Profile Name</label>
          <input
            type="text"
            className="input-field"
            placeholder="e.g. Living Room AP"
            value={deviceName}
            onChange={e => setDeviceName(e.target.value)}
            required
            style={{ width: '100%' }}
          />
        </div>

        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>SSID (Wi-Fi Name)</label>
          <input
            type="text"
            className="input-field"
            placeholder="Mikrotik WIFI"
            value={wifiName}
            onChange={e => setWifiName(e.target.value)}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Support Contact Name</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Faris Hamad"
              value={supportName}
              onChange={e => setSupportName(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Support Phone Number</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. +249906677515"
              value={supportPhone}
              onChange={e => setSupportPhone(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div>
          <label className="label" style={{ marginBottom: '8px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Hardware Model</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '10px' }}>
            {(['hap-ax2', 'hap-ax3', 'l009', 'hap-lite', 'hap-ac2', 'hap-ac3', 'hap-ax-lite', 'chr', 'other'] as const).map(model => (
              <button
                key={model}
                type="button"
                style={{
                  padding: '12px 5px',
                  borderRadius: '10px',
                  border: '1.2px solid var(--glass-border)',
                  backgroundColor: routerModel === model ? 'var(--primary)' : 'var(--input-bg)',
                  color: '#fff',
                  fontSize: '11px',
                  fontWeight: '700',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: routerModel === model ? '0 4px 12px rgba(var(--primary-rgb), 0.2)' : 'none'
                }}
                onClick={() => setRouterModel(model)}
              >
                {model === 'other'
                  ? 'Other'
                  : model === 'hap-lite'
                  ? 'hAP Lite'
                  : model === 'hap-ac2'
                  ? 'hAP ac²'
                  : model === 'hap-ax2'
                  ? 'hAP ax²'
                  : model === 'hap-ax3'
                  ? 'hAP ax³'
                  : model === 'hap-ac3'
                  ? 'hAP ac³'
                  : model === 'hap-ax-lite'
                  ? 'hAP ax lite'
                  : model === 'chr'
                  ? 'CHR'
                  : model.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Authorized Owners (comma-separated emails)</label>
          <input
            type="text"
            className="input-field"
            placeholder="e.g. owner1@example.com, owner2@example.com"
            value={ownersList}
            onChange={e => setOwnersList(e.target.value)}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Admin Username</label>
            <input
              type="text"
              className="input-field"
              value={user}
              onChange={e => setUser(e.target.value)}
              required
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Admin Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="Leave empty if none"
              value={pass}
              onChange={e => setPass(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div style={{ marginTop: '8px' }}>
          <button
            type="submit"
            className="btn-primary"
            style={{ width: '100%', gap: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center', height: '48px', borderRadius: '12px' }}
            disabled={isLoading}
          >
            {isLoading ? 'Communicating with VPS...' : 'Generate Terminal Script'}
          </button>
        </div>
      </form>

      {/* Script View Section/Modal */}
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
            padding: '24px',
            borderRadius: '16px',
            border: '1.5px solid var(--glass-border)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px', letterSpacing: '-0.3px' }}>
                <ShieldCheck size={22} /> RouterOS Setup Script
              </h3>
              <button
                style={{ color: 'var(--text-muted)', fontSize: '24px', fontWeight: '700', border: 'none', background: 'none', cursor: 'pointer' }}
                onClick={() => setShowScriptModal(false)}
              >
                &times;
              </button>
            </div>

            <div style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', padding: '12px', borderRadius: '10px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '12px', color: '#ef4444', lineHeight: 1.4 }}>
                <strong>Important:</strong> Copy the script, open WinBox Terminal or SSH into your MikroTik router, and paste it. This will configure the WireGuard tunnel and management ports automatically.
              </div>
            </div>

            <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: '200px' }}>
              <textarea
                readOnly
                value={generatedScript}
                style={{
                  width: '100%',
                  flex: 1,
                  fontFamily: 'Courier New, monospace',
                  fontSize: '11px',
                  backgroundColor: '#0c0c0e',
                  border: '1.2px solid var(--glass-border)',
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
                  padding: '8px 16px',
                  fontSize: '12px',
                  fontWeight: '700',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
                }}
                onClick={copyScript}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy Script'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
