import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { signInWithEmail } from '@/lib/actions/auth';
import { AlertCircle, Compass } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  let currentUser = null;

  if (authData.user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .maybeSingle();
    currentUser = profile || { email: authData.user.email, role: 'PLAYER' };
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-black">
      <Navbar user={currentUser} />

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-12 flex flex-col justify-center">
        <div className="glass-panel rounded-3xl p-8 border border-cyan-500/20 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

          {/* Heading */}
          <div className="text-center mb-6">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan mb-3">
              <Compass className="h-6 w-6 stroke-[2.5]" />
            </div>
            <h1 className="text-2xl font-black text-white uppercase tracking-wider">Sign In to HUNTSCAPE</h1>
            <p className="mt-1 text-xs text-gray-400">
              Enter your credentials to access your portal
            </p>
          </div>

          {/* Warning/Error Banner */}
          {params.error === 'unauthorized_admin_access' && (
            <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
              <div>
                <strong className="font-semibold block">Access Denied to /admin</strong>
                Your account does not have ADMIN authorization. Server-side role guard blocked access.
              </div>
            </div>
          )}

          {params.error && params.error !== 'unauthorized_admin_access' && (
            <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
              <div>
                <strong className="font-semibold block">Sign In Failed</strong>
                {params.error}
              </div>
            </div>
          )}

          {/* Sign In Form */}
          <form action={signInWithEmail} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                required
                placeholder="hunter@campus.edu"
                className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Password
              </label>
              <input
                type="password"
                name="password"
                required
                placeholder="••••••••"
                className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 transition-all"
              />
            </div>

            <button
              type="submit"
              className="btn-cyber-primary w-full rounded-xl py-3.5 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              Sign In
            </button>
          </form>

          {/* Link to Register */}
          <div className="mt-6 text-center text-xs text-gray-400">
            Don't have an account yet?{' '}
            <Link href="/register" className="font-bold text-cyan hover:underline">
              Create Registration Profile
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
