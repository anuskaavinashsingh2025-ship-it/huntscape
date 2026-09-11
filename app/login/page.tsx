import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { signInWithEmail, setDemoUserRole } from '@/lib/actions/auth';
import { Shield, User, AlertCircle, Compass } from 'lucide-react';
import { cookies } from 'next/headers';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; error?: string }>;
}) {
  const params = await searchParams;
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get('huntscape_demo_user');
  let currentUser = null;
  if (demoCookie) {
    try {
      currentUser = JSON.parse(demoCookie.value);
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-gray-100 selection:bg-emerald-500 selection:text-gray-950">
      <Navbar user={currentUser} />

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-12 flex flex-col justify-center">
        <div className="glass-panel rounded-3xl p-8 border border-gray-800 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

          {/* Heading */}
          <div className="text-center mb-6">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-3">
              <Compass className="h-6 w-6 stroke-[2.5]" />
            </div>
            <h1 className="text-2xl font-bold text-white">Sign In to HUNTSCAPE</h1>
            <p className="mt-1 text-sm text-gray-400">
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
                className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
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
                className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-gray-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition-all"
            >
              Sign In
            </button>
          </form>

          {/* Quick Interactive Role Simulator */}
          <div className="mt-8 border-t border-gray-800/80 pt-6">
            <p className="text-center text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
              Interactive Role Authorization Test
            </p>
            <div className="grid grid-cols-2 gap-3">
              <form action={async () => { 'use server'; await setDemoUserRole('PLAYER'); }}>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20 transition-all"
                >
                  <User className="h-3.5 w-3.5" />
                  Test as PLAYER
                </button>
              </form>

              <form action={async () => { 'use server'; await setDemoUserRole('ADMIN'); }}>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-500/10 px-3 py-2 text-xs font-bold text-purple-300 hover:bg-purple-500/20 transition-all"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Test as ADMIN
                </button>
              </form>
            </div>
          </div>

          {/* Link to Register */}
          <div className="mt-6 text-center text-xs text-gray-400">
            Don't have an account yet?{' '}
            <Link href="/register" className="font-semibold text-emerald-400 hover:underline">
              Create Registration Profile
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
