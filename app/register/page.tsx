import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { UserPlus, Shield, User } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import RegisterForm from '@/components/RegisterForm';

export default async function RegisterPage() {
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
        <div className="glass-panel rounded-3xl p-8 border border-gray-800 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

          {/* Heading */}
          <div className="text-center mb-6">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 mb-3">
              <UserPlus className="h-6 w-6 stroke-[2.5]" />
            </div>
            <h1 className="text-2xl font-bold text-white">Create Registration Profile</h1>
            <p className="mt-1 text-sm text-gray-400">
              Register your account for HUNTSCAPE
            </p>
          </div>

          {/* Register Form */}
          <RegisterForm />

          {/* Link to Sign In */}
          <div className="mt-6 text-center text-xs text-gray-400">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-emerald-400 hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
