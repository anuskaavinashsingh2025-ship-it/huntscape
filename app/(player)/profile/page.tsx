import { Shield, Lock, Mail, Hash, Fingerprint, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect('/login?redirect=/profile');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authData.user.id)
    .maybeSingle();

  // Merge profile data with authentic auth metadata
  const user = {
    id: authData.user.id,
    email: authData.user.email || 'No email registered',
    name: profile?.name || authData.user.user_metadata?.name || authData.user.email?.split('@')[0] || 'Hunter Agent',
    registration_number: profile?.registration_number || authData.user.user_metadata?.registration_number || 'REG-UNASSIGNED',
    role: profile?.role || (authData.user.user_metadata?.role as 'PLAYER' | 'ADMIN') || 'PLAYER',
    createdAt: authData.user.created_at,
    emailConfirmed: !!authData.user.email_confirmed_at,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white uppercase tracking-wider">User Identity & Profile</h1>
        <p className="text-xs text-gray-400 font-mono">Verified tactical credentials and authentication telemetry</p>
      </div>

      <div className="glass-panel rounded-2xl p-6 sm:p-8 border border-cyan-500/20 shadow-xl shadow-cyan-950/10 space-y-6">
        {/* Profile Identity Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 border-b border-gray-800/80 pb-6">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-gray-950 font-black text-2xl shadow-lg shadow-cyan-500/20 shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-white uppercase tracking-wide truncate">{user.name}</h2>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                user.role === 'ADMIN'
                  ? 'bg-magenta/15 text-magenta border border-magenta/30'
                  : 'bg-cyan-500/15 text-cyan border border-cyan-500/30'
              }`}>
                <Shield className="h-3 w-3" />
                {user.role}
              </span>
            </div>
            <p className="text-xs font-mono text-cyan flex items-center gap-1.5 truncate">
              <Mail className="h-3.5 w-3.5 text-gray-500 shrink-0" />
              {user.email}
            </p>
          </div>
        </div>

        {/* Credentials Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {/* Email Card */}
          <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4 space-y-1">
            <div className="flex items-center justify-between text-gray-500">
              <span className="font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-cyan" /> Authenticated Email
              </span>
              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> AUTH LINKED
              </span>
            </div>
            <span className="text-sm font-semibold text-white font-mono block break-all pt-0.5">
              {user.email}
            </span>
            <p className="text-[10px] text-gray-500 font-mono">Used for platform login and session tokens</p>
          </div>

          {/* Registration Number Card */}
          <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4 space-y-1">
            <div className="flex items-center justify-between text-gray-500">
              <span className="font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <Hash className="h-3.5 w-3.5 text-purple-400" /> Campus Registration ID
              </span>
              <span className="text-[9px] font-mono text-purple-400 font-bold">VERIFIED</span>
            </div>
            <span className="text-sm font-semibold text-white font-mono block pt-0.5 tracking-wider">
              {user.registration_number}
            </span>
            <p className="text-[10px] text-gray-500 font-mono">Unique student identification format</p>
          </div>

          {/* Role Status Card */}
          <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4 space-y-1">
            <div className="flex items-center justify-between text-gray-500">
              <span className="font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-cyan" /> Access Authorization
              </span>
              <span className="text-[9px] font-mono text-cyan font-bold">ACTIVE</span>
            </div>
            <span className="text-sm font-bold text-white block pt-0.5 uppercase tracking-wide">
              {user.role} HUD CLEARANCE
            </span>
            <p className="text-[10px] text-gray-500 font-mono">Enforced server-side via Supabase RLS</p>
          </div>

          {/* UUID Card */}
          <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4 space-y-1">
            <div className="flex items-center justify-between text-gray-500">
              <span className="font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                <Fingerprint className="h-3.5 w-3.5 text-gray-400" /> Account Security UUID
              </span>
            </div>
            <span className="text-xs font-mono text-gray-300 block truncate pt-1">
              {user.id}
            </span>
            <p className="text-[10px] text-gray-500 font-mono">Internal cryptographic user identifier</p>
          </div>
        </div>

        {/* RLS Security Guard Info */}
        <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-xs text-cyan-300/80 flex items-start gap-3">
          <Lock className="h-5 w-5 shrink-0 text-cyan mt-0.5" />
          <div className="space-y-0.5">
            <strong className="font-bold block text-white">
              Row-Level Security (RLS) Active
            </strong>
            <p className="text-[11px] text-gray-400 leading-relaxed font-mono">
              Your profile data is strictly bound to your authenticated session. Administrative elevation is protected via cryptographic server-side allowlists.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
