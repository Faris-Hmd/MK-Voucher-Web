"use client";

import React from 'react';
import { useParams } from 'next/navigation';
import useSWR from 'swr';

import { fetchSingleRouterStatusAPI } from '@/api';
import { RouterProvider } from '@/context/RouterContext';

export default function RouterSubLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const routerId = params?.routerId as string;

  // Poll status of specific active router every 30 seconds
  const { data: status, error, isLoading, mutate } = useSWR(
    routerId ? `router-status-${routerId}` : null,
    () => fetchSingleRouterStatusAPI(routerId),
    {
      refreshInterval: 30000,
      revalidateOnFocus: true,
      dedupingInterval: 5000,
    }
  );

  const isConnected = !!(status?.online || status?.status === 'online');



  return (
    <RouterProvider value={{
      routerId,
      status: status || null,
      isConnected,
      isLoading,
      mutate,
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', flex: 1 }}>
        {/* Child Pages */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%' }}>
          {children}
        </div>
      </div>
    </RouterProvider>
  );
}
