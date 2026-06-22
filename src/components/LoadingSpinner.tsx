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
        top: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(8px)',
        border: '1.2px solid var(--glass-border)',
        padding: '6px 14px',
        borderRadius: '20px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        zIndex: 1000,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
        pointerEvents: 'none' /* Allows touches and clicks to pass through on mobile */
      }}>
        <div 
          className="spinner"
          style={{
            width: '14px',
            height: '14px',
            borderRadius: '50%',
            border: '2px solid var(--glass-border)',
            borderTopColor: 'var(--primary)'
          }} 
        />
        {message && (
          <span style={{ 
            color: 'var(--foreground)', 
            fontSize: '11px', 
            fontWeight: '600', 
            whiteSpace: 'nowrap',
            letterSpacing: '0.2px'
          }}>
            {message}
          </span>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 0', width: '100%' }}>
      {spinnerEl}
    </div>
  );
}
