"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShieldCheck, Copy, Check, ChevronDown } from 'lucide-react';
import { generateCloudScriptAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { auth } from '@/lib/firebase';

type RouterModel = 'hap-ax2' | 'l009' | 'hap-lite' | 'hap-ac2' | 'hap-ac3' | 'hap-ax3' | 'hap-ax-lite' | 'chr' | 'other';

const MODEL_LABELS: Record<RouterModel, string> = {
  'hap-ax2': 'hAP ax²',
  'hap-ax3': 'hAP ax³',
  'hap-ac2': 'hAP ac²',
  'hap-ac3': 'hAP ac³',
  'hap-ax-lite': 'hAP ax lite',
  'hap-lite': 'hAP Lite',
  'l009': 'L009',
  'chr': 'CHR',
  'other': 'Other',
};

const MODEL_ORDER: RouterModel[] = [
  'hap-ax2', 'hap-ax3', 'l009', 'hap-lite', 'hap-ac2', 'hap-ac3', 'hap-ax-lite', 'chr', 'other'
];

const TIMEZONE_LABELS: Record<string, string> = {
  'Asia/Riyadh': 'Asia/Riyadh (Saudi Arabia)',
  'Asia/Dubai': 'Asia/Dubai (UAE)',
  'Asia/Kuwait': 'Asia/Kuwait',
  'Asia/Qatar': 'Asia/Qatar',
  'Asia/Bahrain': 'Asia/Bahrain',
  'Asia/Muscat': 'Asia/Muscat (Oman)',
  'Asia/Amman': 'Asia/Amman (Jordan)',
  'Asia/Beirut': 'Asia/Beirut (Lebanon)',
  'Asia/Damascus': 'Asia/Damascus (Syria)',
  'Asia/Baghdad': 'Asia/Baghdad (Iraq)',
  'Africa/Khartoum': 'Africa/Khartoum (Sudan)',
  'Africa/Cairo': 'Africa/Cairo (Egypt)',
  'Europe/London': 'Europe/London (GMT)',
  'Europe/Istanbul': 'Europe/Istanbul',
  'UTC': 'UTC / GMT',
};

const TIMEZONE_ORDER = [
  'Africa/Khartoum',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Kuwait',
  'Asia/Qatar',
  'Asia/Bahrain',
  'Asia/Muscat',
  'Asia/Amman',
  'Asia/Beirut',
  'Asia/Damascus',
  'Asia/Baghdad',
  'Africa/Cairo',
  'Europe/London',
  'Europe/Istanbul',
  'UTC',
];

export default function RegisterRouterPage() {
  const router = useRouter();
  const { showAlert } = useModal();
  const [isLoading, setIsLoading] = useState(false);

  const [deviceName, setDeviceName] = useState('');
  const [routerModel, setRouterModel] = useState<RouterModel>('hap-ax2');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [timezone, setTimezone] = useState('Africa/Khartoum');
  const [isTimezoneDropdownOpen, setIsTimezoneDropdownOpen] = useState(false);
  const [user, setUser] = useState('admin');
  const [pass, setPass] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');

  useEffect(() => {
    if (auth.currentUser?.email) {
      setOwnerEmail(auth.currentUser.email);
    }
  }, []);

  // Script state — no modal, just inline copy button
  const [generatedScript, setGeneratedScript] = useState('');
  const [copied, setCopied] = useState(false);

  const handleGenerateScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceName.trim()) {
      showAlert('Required Field', 'Please fill out the Device Label.', 'warning');
      return;
    }
    if (!ownerEmail.trim()) {
      showAlert('Required Field', 'Please enter the owner email.', 'warning');
      return;
    }

    setIsLoading(true);
    setGeneratedScript('');
    setCopied(false);
    try {
      const routerId = `cloud_${Date.now()}`;
      const data = await generateCloudScriptAPI({
        id: routerId,
        name: deviceName,
        model: routerModel,
        wifiName: 'Mikrotik WIFI',
        user: user,
        pass: pass,
        supportName: '',
        supportPhone: '',
        owners: [ownerEmail.trim()],
        timezone: timezone,
      });
      if (data && data.script) {
        setGeneratedScript(data.script);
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
      textArea.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        if (document.execCommand('copy')) handleCopySuccess();
        else showAlert('Copy Failed', 'Please copy the text manually.', 'warning');
      } catch {
        showAlert('Copy Failed', 'Please copy the text manually.', 'warning');
      }
      document.body.removeChild(textArea);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(generatedScript)
        .then(handleCopySuccess)
        .catch(() => fallbackCopy(generatedScript));
    } else {
      fallbackCopy(generatedScript);
    }
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '24px 16px' }}>
      {/* Header */}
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
            Create a cloud management profile &amp; generate a connection script
          </p>
        </div>
      </div>

      <form onSubmit={handleGenerateScript} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '18px', padding: '20px' }}>

        {/* Device Label */}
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

        {/* Hardware Model — dropdown matching settings style */}
        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Hardware Model</label>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsModelDropdownOpen(v => !v)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--glass-border)',
                backgroundColor: 'var(--input-bg)',
                color: 'var(--foreground)',
                cursor: 'pointer',
                height: '40px',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: '600' }}>{MODEL_LABELS[routerModel]}</span>
              <ChevronDown
                size={16}
                style={{
                  transform: isModelDropdownOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.25s',
                  color: 'var(--text-muted)',
                }}
              />
            </button>

            {isModelDropdownOpen && (
              <>
                <div
                  style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 140 }}
                  onClick={() => setIsModelDropdownOpen(false)}
                />
                <div
                  className="custom-select-options"
                  style={{ top: 'calc(100% + 4px)', borderRadius: '8px', zIndex: 150, width: '100%', boxSizing: 'border-box' }}
                >
                  {MODEL_ORDER.map(model => {
                    const isSelected = routerModel === model;
                    return (
                      <button
                        key={model}
                        type="button"
                        className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                        onClick={() => { setRouterModel(model); setIsModelDropdownOpen(false); }}
                        style={{
                          padding: '8px 10px',
                          fontSize: '12px',
                          borderRadius: '6px',
                          textAlign: 'left',
                          width: '100%',
                          backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                          color: isSelected ? '#fff' : 'var(--foreground)',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'block',
                        }}
                      >
                        {MODEL_LABELS[model]}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* System Timezone — dropdown matching Hardware Model style */}
        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>System Timezone</label>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsTimezoneDropdownOpen(v => !v)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid var(--glass-border)',
                backgroundColor: 'var(--input-bg)',
                color: 'var(--foreground)',
                cursor: 'pointer',
                height: '40px',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: '600' }}>{TIMEZONE_LABELS[timezone] || timezone}</span>
              <ChevronDown
                size={16}
                style={{
                  transform: isTimezoneDropdownOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.25s',
                  color: 'var(--text-muted)',
                }}
              />
            </button>

            {isTimezoneDropdownOpen && (
              <>
                <div
                  style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 140 }}
                  onClick={() => setIsTimezoneDropdownOpen(false)}
                />
                <div
                  className="custom-select-options"
                  style={{ top: 'calc(100% + 4px)', borderRadius: '8px', zIndex: 150, width: '100%', boxSizing: 'border-box', maxHeight: '200px', overflowY: 'auto' }}
                >
                  {TIMEZONE_ORDER.map(tz => {
                    const isSelected = timezone === tz;
                    return (
                      <button
                        key={tz}
                        type="button"
                        className={`custom-select-option ${isSelected ? 'selected' : ''}`}
                        onClick={() => { setTimezone(tz); setIsTimezoneDropdownOpen(false); }}
                        style={{
                          padding: '8px 10px',
                          fontSize: '12px',
                          borderRadius: '6px',
                          textAlign: 'left',
                          width: '100%',
                          backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                          color: isSelected ? '#fff' : 'var(--foreground)',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'block',
                        }}
                      >
                        {TIMEZONE_LABELS[tz] || tz}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Owner Email (single) */}
        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>Owner Email</label>
          <input
            type="email"
            className="input-field"
            placeholder="owner@example.com"
            value={ownerEmail}
            onChange={e => setOwnerEmail(e.target.value)}
            required
            style={{ width: '100%' }}
          />
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Additional owners can be added from Settings after registration.
          </p>
        </div>


        {/* Admin Credentials */}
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

        {/* Generate Button */}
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

      {/* Inline Copy Button — shown after script is generated, no modal */}
      {generatedScript && (
        <div
          className="glass-card"
          style={{
            marginTop: '16px',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            borderLeft: '4px solid var(--primary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck size={20} color="var(--primary)" />
            <div>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>
                RouterOS Script Ready
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                Copy and paste into WinBox Terminal or SSH session.
              </p>
            </div>
          </div>
          <button
            onClick={copyScript}
            style={{
              backgroundColor: copied ? 'var(--accent)' : 'var(--primary)',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 20px',
              fontSize: '13px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              transition: 'background-color 0.2s',
            }}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied!' : 'Copy Script'}
          </button>
        </div>
      )}
    </div>
  );
}
