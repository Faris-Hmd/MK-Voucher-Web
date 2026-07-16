"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ShieldCheck, Copy, Check, ChevronDown, Terminal, X } from 'lucide-react';
import { generateCloudScriptAPI } from '@/api';
import { useModal } from '@/context/ModalContext';
import { useLanguage } from '@/context/LanguageContext';
import { supabase } from '@/lib/supabase';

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

const getTimezoneLabel = (tz: string, isRtl: boolean) => {
  if (isRtl) {
    const RTL_TIMEZONE_LABELS: Record<string, string> = {
      'Asia/Riyadh': 'الرياض (المملكة العربية السعودية)',
      'Asia/Dubai': 'دبي (الإمارات العربية المتحدة)',
      'Asia/Kuwait': 'الكويت',
      'Asia/Qatar': 'قطر',
      'Asia/Bahrain': 'البحرين',
      'Asia/Muscat': 'مسقط (عمان)',
      'Asia/Amman': 'عمان (الأردن)',
      'Asia/Beirut': 'بيروت (لبنان)',
      'Asia/Damascus': 'دمشق (سوريا)',
      'Asia/Baghdad': 'بغداد (العراق)',
      'Africa/Khartoum': 'الخرطوم (السودان)',
      'Africa/Cairo': 'القاهرة (مصر)',
      'Europe/London': 'لندن (GMT)',
      'Europe/Istanbul': 'إسطنبول',
      'UTC': 'التوقيت العالمي الموحد (UTC)',
    };
    return RTL_TIMEZONE_LABELS[tz] || tz;
  }
  return TIMEZONE_LABELS[tz] || tz;
};

export default function RegisterRouterPage() {
  const router = useRouter();
  const { showAlert } = useModal();
  const { t, isRtl } = useLanguage();
  const [isLoading, setIsLoading] = useState(false);

  const [deviceName, setDeviceName] = useState('');
  const [routerModel, setRouterModel] = useState<RouterModel>('hap-ax2');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [timezone, setTimezone] = useState('Africa/Khartoum');
  const [isTimezoneDropdownOpen, setIsTimezoneDropdownOpen] = useState(false);
  const [user, setUser] = useState('admin');
  const [password, setPassword] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.email) {
        setOwnerEmail(session.user.email);
      }
    };
    fetchUser();
  }, []);

  // Script state — with modal popup and inline fallback
  const [generatedScript, setGeneratedScript] = useState('');
  const [copied, setCopied] = useState(false);
  const [showScriptModal, setShowScriptModal] = useState(false);

  const handleGenerateScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceName.trim()) {
      showAlert(t('registerRouter.requiredFieldTitle'), t('registerRouter.requiredFieldDesc'), 'warning');
      return;
    }
    if (!ownerEmail.trim()) {
      showAlert(t('registerRouter.requiredFieldTitle'), t('registerRouter.ownerRequiredDesc'), 'warning');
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
        password: password,
        supportName: '',
        supportPhone: '',
        owners: [ownerEmail.trim()],
        timezone: timezone,
      });
      if (data && data.script) {
        setGeneratedScript(data.script);
        setShowScriptModal(true);
      } else {
        throw new Error('No script content returned from server.');
      }
    } catch (e: any) {
      console.error(e);
      showAlert(t('registerRouter.generationFailed'), t('registerRouter.generationFailedDesc', { error: e.message }), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const copyScript = () => {
    const handleCopySuccess = () => {
      setCopied(true);
      setTimeout(() => {
        showAlert(t('registerRouter.copySuccessTitle'), t('registerRouter.copySuccessDesc'), 'success');
        setShowScriptModal(false);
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
        else showAlert(t('registerRouter.copyFailed'), t('registerRouter.copyFailedDesc'), 'warning');
      } catch {
        showAlert(t('registerRouter.copyFailed'), t('registerRouter.copyFailedDesc'), 'warning');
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
          <ArrowLeft size={20} style={{ transform: isRtl ? 'rotate(180deg)' : 'none' }} />
        </button>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: '800', margin: 0, color: 'var(--foreground)', letterSpacing: '-0.4px' }}>
            {t('registerRouter.title')}
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
            {t('registerRouter.subtitle')}
          </p>
        </div>
      </div>

      <form onSubmit={handleGenerateScript} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '18px', padding: '20px' }}>

        {/* Device Label */}
        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('registerRouter.deviceLabel')}</label>
          <input
            type="text"
            className="input-field"
            placeholder={t('registerRouter.deviceLabelPlaceholder')}
            value={deviceName}
            onChange={e => setDeviceName(e.target.value)}
            required
            style={{ width: '100%' }}
          />
        </div>

        {/* Hardware Model — dropdown matching settings style */}
        <div>
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('registerRouter.hardwareModel')}</label>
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
              <span style={{ fontSize: '13px', fontWeight: '600' }}>
                {routerModel === 'other' ? (isRtl ? 'أخرى' : 'Other') : MODEL_LABELS[routerModel]}
              </span>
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
                          textAlign: isRtl ? 'right' : 'left',
                          width: '100%',
                          backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                          color: isSelected ? '#fff' : 'var(--foreground)',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'block',
                        }}
                      >
                        {model === 'other' ? (isRtl ? 'أخرى' : 'Other') : MODEL_LABELS[model]}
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
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('registerRouter.timezone')}</label>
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
              <span style={{ fontSize: '13px', fontWeight: '600' }}>{getTimezoneLabel(timezone, isRtl)}</span>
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
                          textAlign: isRtl ? 'right' : 'left',
                          width: '100%',
                          backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                          color: isSelected ? '#fff' : 'var(--foreground)',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'block',
                        }}
                      >
                        {getTimezoneLabel(tz, isRtl)}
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
          <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('registerRouter.ownerEmail')}</label>
          <input
            type="email"
            className="input-field"
            placeholder={t('registerRouter.ownerEmailPlaceholder')}
            value={ownerEmail}
            onChange={e => setOwnerEmail(e.target.value)}
            required
            style={{ width: '100%' }}
          />
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {t('registerRouter.ownerEmailHelp')}
          </p>
        </div>


        {/* Admin Credentials */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('registerRouter.adminUser')}</label>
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
            <label className="label" style={{ marginBottom: '6px', display: 'block', fontWeight: '600', fontSize: '13px' }}>{t('registerRouter.adminPass')}</label>
            <input
              type="password"
              className="input-field"
              placeholder={t('registerRouter.adminPassPlaceholder')}
              value={password}
              onChange={e => setPassword(e.target.value)}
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
            {isLoading ? t('registerRouter.submitting') : t('registerRouter.generateBtn')}
          </button>
        </div>
      </form>

      {/* Inline Copy Button — fallback after script is generated if modal is closed */}
      {generatedScript && !showScriptModal && (
        <div
          className="glass-card"
          style={{
            marginTop: '16px',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            borderLeft: isRtl ? 'none' : '4px solid var(--primary)',
            borderRight: isRtl ? '4px solid var(--primary)' : 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck size={20} color="var(--primary)" />
            <div>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>
                {t('registerRouter.scriptReady')}
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                {t('registerRouter.scriptReadyDesc')}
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
            {copied ? t('registerRouter.copied') : t('registerRouter.copyScript')}
          </button>
        </div>
      )}

      {/* Script Copy Popup Modal */}
      {showScriptModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px',
        }}>
          <div 
            className="glass-card" 
            style={{
              maxWidth: '560px',
              width: '100%',
              backgroundColor: 'var(--card-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '20px',
              padding: '24px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              color: 'var(--foreground)',
              animation: 'fadeIn 0.2s ease-out',
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Terminal size={22} color="var(--primary)" />
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', letterSpacing: '-0.4px' }}>
                  {t('registerRouter.gatewayScriptTitle')}
                </h3>
              </div>
              <button 
                onClick={() => setShowScriptModal(false)}
                style={{ 
                  background: 'transparent', 
                  border: 'none', 
                  color: 'var(--text-muted)', 
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  transition: 'background-color 0.2s',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--foreground)', fontWeight: '600', lineHeight: '1.5' }}>
                {t('registerRouter.modalInstruction')}
              </p>
              <p style={{ margin: '8px 0 0', fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5' }}>
                {t('registerRouter.modalWinboxHelp')}
              </p>
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => setShowScriptModal(false)}
                style={{
                  padding: '10px 20px',
                  borderRadius: '10px',
                  border: '1.5px solid var(--glass-border)',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--foreground)',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={copyScript}
                style={{
                  padding: '10px 24px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: copied ? 'var(--accent)' : 'var(--primary)',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: '700',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? t('registerRouter.copied') : t('registerRouter.copyScript')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
