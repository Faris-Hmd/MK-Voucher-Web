import React from 'react';
import { ModalProvider } from '@/context/ModalContext';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ModalProvider>
      <div className="public-layout-container" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {children}
      </div>
    </ModalProvider>
  );
}
