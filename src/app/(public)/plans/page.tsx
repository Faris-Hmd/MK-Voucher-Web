"use client";

import React, { useState, useEffect } from 'react';
import { Ticket, ArrowLeft, Check, Sparkles, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/context/LanguageContext';

export default function PlansPage() {
  const { t, isRtl } = useLanguage();
  const [user, setUser] = useState<any>(null);
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'quota1' | 'quota2'>('quota1');
  const [selectedDuration, setSelectedDuration] = useState<'1m' | '3m' | '6m' | '12m'>('3m');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
    });
  }, []);

  const getPrice = (plan: 'free' | 'quota1' | 'quota2', duration: '1m' | '3m' | '6m' | '12m') => {
    if (plan === 'free') return 'Free';
    
    // Example base prices:
    // Quota 1 (10 Routers): 1m = 10,000 SDG, 3m = 27,000 SDG (10% off), 6m = 48,000 SDG (20% off), 12m = 84,000 SDG (30% off)
    // Quota 2 (20 Routers): 1m = 18,000 SDG, 3m = 48,600 SDG (10% off), 6m = 86,400 SDG (20% off), 12m = 151,200 SDG (30% off)
    const prices = {
      quota1: { '1m': 10000, '3m': 27000, '6m': 48000, '12m': 84000 },
      quota2: { '1m': 18000, '3m': 48600, '6m': 86400, '12m': 151200 },
    };

    return `${prices[plan][duration].toLocaleString()} SDG`;
  };

  const getRemainingDaysText = (duration: string) => {
    if (duration === '1m') return '30 Days';
    if (duration === '3m') return '90 Days';
    if (duration === '6m') return '180 Days';
    if (duration === '12m') return '365 Days';
    return '';
  };

  const planLabel = {
    free: 'Free Trial',
    quota1: 'Quota 1 (10 Routers)',
    quota2: 'Quota 2 (20 Routers)'
  };

  const durationLabel = {
    '1m': '1 Month',
    '3m': '3 Months',
    '6m': '6 Months',
    '12m': '12 Months'
  };

  const waMessage = `Hello MIKMAN Support,\n\nI would like to subscribe to the following plan:\n- Account: ${user?.email || 'New User'}\n- Plan: ${planLabel[selectedPlan]}\n- Duration: ${selectedPlan === 'free' ? '30 Days' : durationLabel[selectedDuration]}\n\nPlease guide me on how to proceed.`;

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--background)',
      color: 'var(--foreground)',
      fontFamily: 'var(--font-family)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '40px 20px',
      boxSizing: 'border-box'
    }}>
      {/* Top Navigation */}
      <div style={{
        maxWidth: '1000px',
        width: '100%',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '40px'
      }}>
        <Link href="/" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          color: 'var(--text-muted)',
          fontSize: '13px',
          fontWeight: 700,
          textDecoration: 'none'
        }}>
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            backgroundColor: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Ticket size={18} color="#fff" style={{ transform: 'rotate(-45deg)' }} />
          </div>
          <span style={{ fontSize: '15px', fontWeight: '850', color: 'var(--foreground)', letterSpacing: '-0.3px' }}>
            MIKMAN
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div style={{
        maxWidth: '1000px',
        width: '100%',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}>
        <h1 style={{ fontSize: '32px', fontWeight: '900', letterSpacing: '-0.8px', margin: '0 0 12px' }}>
          Choose Your MIKMAN Plan
        </h1>
        <p style={{ fontSize: '15px', color: 'var(--text-muted)', maxWidth: '540px', margin: '0 0 40px', lineHeight: 1.5 }}>
          Manage your MikroTik captive portal hotspots remotely. Create, sell, and print vouchers with ease using our cloud-managed dashboards.
        </p>

        {/* Pricing Duration Toggle */}
        <div style={{
          display: 'inline-flex',
          backgroundColor: 'var(--secondary)',
          borderRadius: '12px',
          padding: '4px',
          border: '1px solid var(--glass-border)',
          marginBottom: '40px',
          gap: '4px'
        }}>
          {(['1m', '3m', '6m', '12m'] as const).map(d => {
            const isSel = selectedDuration === d;
            const discount = d === '3m' ? '10% Off' : d === '6m' ? '20% Off' : d === '12m' ? '30% Off' : null;
            return (
              <button
                key={d}
                onClick={() => setSelectedDuration(d)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '750',
                  backgroundColor: isSel ? 'var(--primary)' : 'transparent',
                  color: isSel ? '#ffffff' : 'var(--text-muted)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '2px',
                  transition: 'all 0.2s ease',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                <span>{durationLabel[d]}</span>
                {discount && (
                  <span style={{
                    fontSize: '8px',
                    fontWeight: '800',
                    color: isSel ? '#ffffff' : 'var(--accent)',
                    opacity: 0.9
                  }}>
                    {discount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Plans Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '24px',
          width: '100%',
          marginBottom: '40px'
        }}>
          {/* Free Trial Card */}
          <div style={{
            background: 'var(--card-bg)',
            border: '1.5px solid ' + (selectedPlan === 'free' ? 'var(--primary)' : 'var(--glass-border)'),
            borderRadius: '20px',
            padding: '32px 24px',
            display: 'flex',
            flexDirection: 'column',
            textAlign: 'left',
            cursor: 'pointer',
            transition: 'transform 0.2s, border-color 0.2s',
            position: 'relative',
            boxSizing: 'border-box'
          }} onClick={() => setSelectedPlan('free')}>
            <h3 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 8px' }}>Free Trial</h3>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 20px' }}>Perfect to test our services.</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '24px' }}>
              <span style={{ fontSize: '28px', fontWeight: '900' }}>Free</span>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>/ 30 days</span>
            </div>

            <div style={{ borderTop: '1px solid var(--glass-border)', margin: '0 0 24px' }} />

            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>1 MikroTik Router limit</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Unlimited Vouchers generation</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Basic status telemetry</span>
              </li>
            </ul>
          </div>

          {/* Quota 1 Card (Popular) */}
          <div style={{
            background: 'var(--card-bg)',
            border: '2px solid ' + (selectedPlan === 'quota1' ? 'var(--primary)' : 'var(--glass-border)'),
            borderRadius: '20px',
            padding: '32px 24px',
            display: 'flex',
            flexDirection: 'column',
            textAlign: 'left',
            cursor: 'pointer',
            transition: 'transform 0.2s, border-color 0.2s',
            position: 'relative',
            boxSizing: 'border-box',
            boxShadow: selectedPlan === 'quota1' ? '0 10px 30px rgba(59, 116, 214, 0.15)' : 'none'
          }} onClick={() => setSelectedPlan('quota1')}>
            <div style={{
              position: 'absolute',
              top: '-12px',
              right: '24px',
              backgroundColor: 'var(--primary)',
              color: '#fff',
              fontSize: '9px',
              fontWeight: '800',
              padding: '4px 10px',
              borderRadius: '20px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <Sparkles size={10} /> Popular
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 8px' }}>Quota 1 Plan</h3>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 20px' }}>Ideal for small networks & distributors.</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '24px' }}>
              <span style={{ fontSize: '28px', fontWeight: '900' }}>{getPrice('quota1', selectedDuration)}</span>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>/ {getRemainingDaysText(selectedDuration)}</span>
            </div>

            <div style={{ borderTop: '1px solid var(--glass-border)', margin: '0 0 24px' }} />

            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span style={{ fontWeight: 700 }}>Up to 10 Routers limit</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Unlimited Vouchers generation</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Real-time telemetry dashboard</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Priority WhatsApp Support</span>
              </li>
            </ul>
          </div>

          {/* Quota 2 Card */}
          <div style={{
            background: 'var(--card-bg)',
            border: '1.5px solid ' + (selectedPlan === 'quota2' ? 'var(--primary)' : 'var(--glass-border)'),
            borderRadius: '20px',
            padding: '32px 24px',
            display: 'flex',
            flexDirection: 'column',
            textAlign: 'left',
            cursor: 'pointer',
            transition: 'transform 0.2s, border-color 0.2s',
            position: 'relative',
            boxSizing: 'border-box'
          }} onClick={() => setSelectedPlan('quota2')}>
            <h3 style={{ fontSize: '18px', fontWeight: '800', margin: '0 0 8px' }}>Quota 2 Plan</h3>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 20px' }}>For large-scale network infrastructures.</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '24px' }}>
              <span style={{ fontSize: '28px', fontWeight: '900' }}>{getPrice('quota2', selectedDuration)}</span>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>/ {getRemainingDaysText(selectedDuration)}</span>
            </div>

            <div style={{ borderTop: '1px solid var(--glass-border)', margin: '0 0 24px' }} />

            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span style={{ fontWeight: 700 }}>Up to 20 Routers limit</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Unlimited Vouchers generation</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>Full Telemetry + Revenue Stats</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                <Check size={14} color="var(--accent)" />
                <span>24/7 Premium Support</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Selected Plan Summary & Checkout Box */}
        <div style={{
          background: 'var(--card-bg)',
          border: '1px solid var(--glass-border)',
          borderRadius: '16px',
          padding: '24px',
          width: '100%',
          maxWidth: '600px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px',
          boxSizing: 'border-box'
        }}>
          <div style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Selected Subscriptions
            </span>
            <h4 style={{ fontSize: '18px', fontWeight: '850', margin: '4px 0' }}>
              {planLabel[selectedPlan]} · {selectedPlan === 'free' ? '30 Days' : durationLabel[selectedDuration]}
            </h4>
            <div style={{ fontSize: '20px', fontWeight: '850', color: 'var(--primary)' }}>
              Total: {getPrice(selectedPlan, selectedDuration)}
            </div>
          </div>

          <a
            href={`https://wa.me/249966626693?text=${encodeURIComponent(waMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              backgroundColor: '#25d366',
              color: '#ffffff',
              padding: '14px 28px',
              borderRadius: '12px',
              fontSize: '14.5px',
              fontWeight: '750',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 12px rgba(37, 211, 102, 0.2)',
              transition: 'opacity 0.2s',
              width: '100%',
              justifyContent: 'center',
              boxSizing: 'border-box'
            }}
          >
            <MessageCircle size={18} />
            Request Activation via WhatsApp
          </a>

          <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
            Activation requests are processed within 10-15 minutes during standard working hours.
          </p>
        </div>
      </div>
    </div>
  );
}
