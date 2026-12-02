'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { Code2, Loader2 } from 'lucide-react';

export default function AuthCallbackPage() {
  const { refreshSession } = useAuth();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const completeAuth = async () => {
      const ok = await refreshSession();
      if (!active) return;

      if (ok) {
        router.replace('/dashboard');
      } else {
        router.replace('/login?error=oauth_failed');
      }
    };

    void completeAuth();

    return () => {
      active = false;
    };
  }, [refreshSession, router]);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-4">
      <div className="flex flex-col items-center gap-4 p-6 rounded-2xl bg-white dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 shadow-xl backdrop-blur-sm">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-md">
          <Code2 className="h-5 w-5" />
        </div>
        <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Completing sign in...</span>
        </div>
      </div>
    </div>
  );
}
