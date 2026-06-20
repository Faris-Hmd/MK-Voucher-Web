import React from 'react';

interface LoadingSpinnerProps {
  overlay?: boolean;
  message?: string;
}

export default function LoadingSpinner({ overlay = false, message = 'Fetching data...' }: LoadingSpinnerProps) {
  const spinnerEl = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      <div 
        className="spinner"
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          border: '3px solid var(--glass-border)',
          borderTopColor: 'var(--primary)'
        }} 
      />
      {message && <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0, fontWeight: '600', letterSpacing: '0.2px' }}>{message}</p>}
    </div>
  );

  if (overlay) {
    return (
      <div style={{
        position: 'absolute',
        top: 0, 
        left: 0, 
        right: 0, 
        bottom: 0,
        backgroundColor: 'rgba(20, 20, 20, 0.75)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        borderRadius: '16px'
      }}>
        {spinnerEl}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 0', width: '100%' }}>
      {spinnerEl}
    </div>
  );
}
