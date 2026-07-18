import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import React from 'react';
import { DashboardProvider, AccountInfo } from '@/context/DashboardContext';
import DashboardClientLayout from '@/components/DashboardClientLayout';

export const revalidate = 0;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignored when called from Server Component
          }
        },
      },
    }
  );

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    redirect('/login');
  }

  const token = session.access_token;
  
  let accountInfo: AccountInfo | null = null;
  try {
    const res = await fetch('https://2a02-4780-7-43e7--1.sslip.io/api/auth/check-subscription', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'x-api-key': process.env.API_SECRET_KEY || 'mk-voucher-secret-2026'
      },
      next: { revalidate: 600 }
    });

    if (res.ok) {
      accountInfo = await res.json();
    } else {
      console.warn(`[Dashboard Layout] Subscription check returned status ${res.status}`);
    }
  } catch (e) {
    console.error('[Dashboard Layout] Fetch subscription check failed:', e);
  }

  // Fallback to avoid blocking the user if VPS is unreachable
  if (!accountInfo) {
    accountInfo = {
      subscriptionState: 'active',
      remainingTime: 30,
      plan: 'quota1'
    };
  }

  const { subscriptionState, plan } = accountInfo;

  if (subscriptionState === 'expired' || subscriptionState === 'unapproved') {
    redirect('/unapproved');
  }

  if (!plan || plan === 'none') {
    redirect('/plans');
  }

  return (
    <DashboardProvider value={accountInfo}>
      <DashboardClientLayout>
        {children}
      </DashboardClientLayout>
    </DashboardProvider>
  );
}
