"use client";

import React, { createContext, useContext, useState } from 'react';
import { ShieldCheck, AlertTriangle, Rocket, X } from 'lucide-react';

interface ModalContextType {
  showAlert: (title: string, message: string, type?: 'success' | 'error' | 'warning') => void;
  showConfirm: (title: string, message: string, onConfirm: () => void) => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export function ModalProvider({ children }: { children: React.ReactNode }) {
  const [modal, setModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'warning' | 'confirm';
    onConfirm?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'success'
  });

  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setModal({
      isOpen: true,
      title,
      message,
      type,
    });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setModal({
      isOpen: true,
      title,
      message,
      type: 'confirm',
      onConfirm
    });
  };

  return (
    <ModalContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {modal.isOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px',
        }}>
          <div style={{
            background: 'var(--glass-bg, rgba(20, 20, 20, 0.95))',
            border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.1))',
            borderRadius: '16px',
            padding: '24px',
            maxWidth: '450px',
            width: '100%',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            color: 'var(--foreground, #fff)',
            animation: 'fadeIn 0.2s ease-out',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {modal.type === 'success' && <ShieldCheck size={24} color="#22c55e" />}
                {modal.type === 'error' && <AlertTriangle size={24} color="#ef4444" />}
                {modal.type === 'warning' && <AlertTriangle size={24} color="#f59e0b" />}
                {modal.type === 'confirm' && <Rocket size={24} color="var(--primary)" />}
                <h4 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>{modal.title}</h4>
              </div>
              <button 
                onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
                style={{ 
                  background: 'transparent', 
                  border: 'none', 
                  color: 'var(--text-muted, #94a3b8)', 
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>
            
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted, #94a3b8)', lineHeight: 1.5 }}>
              {modal.message}
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
              {modal.type === 'confirm' ? (
                <>
                  <button 
                    style={{ 
                      padding: '8px 16px', 
                      borderRadius: '8px', 
                      border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.1))',
                      backgroundColor: 'transparent',
                      color: 'var(--foreground, #fff)',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
                  >
                    Cancel
                  </button>
                  <button 
                    style={{ 
                      padding: '8px 16px', 
                      borderRadius: '8px', 
                      border: 'none',
                      backgroundColor: 'var(--primary, #3b82f6)',
                      color: '#fff',
                      fontSize: '13px',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                    onClick={() => {
                      setModal(prev => ({ ...prev, isOpen: false }));
                      if (modal.onConfirm) modal.onConfirm();
                    }}
                  >
                    Proceed
                  </button>
                </>
              ) : (
                <button 
                  style={{ 
                    padding: '8px 20px', 
                    borderRadius: '8px', 
                    border: 'none',
                    backgroundColor: modal.type === 'success' ? '#22c55e' : modal.type === 'error' ? '#ef4444' : 'var(--primary, #3b82f6)',
                    color: '#fff',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                  onClick={() => setModal(prev => ({ ...prev, isOpen: false }))}
                >
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
}
