'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import DashboardShell from '@/components/DashboardShell';
import { getSession, type SessionUser } from '@/lib/auth';

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const current = getSession();
    if (!current) {
      router.replace('/');
    } else {
      setSession(current);
    }
    setChecked(true);
  }, [router]);

  if (!checked || !session) {
    return <div className="loading-screen">Loading dashboard...</div>;
  }

  return <DashboardShell session={session} />;
}
