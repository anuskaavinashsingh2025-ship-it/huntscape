import { User, Shield, Key, Lock, CheckCircle2 } from 'lucide-react';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';

export default async function ProfilePage() {
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get('huntscape_demo_user');
  let user = null;

  if (demoCookie) {
    try {
      user = JSON.parse(demoCookie.value);
    } catch {
      // ignore
    }
  } else {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl) {
      const supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .single();
        user = profile || { id: data.user.id, email: data.user.email, role: 'PLAYER' };
      }
    }
  }

  if (!user) {
    user = {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'Hunter Player',
      email: 'player@huntscape.edu',
      registration_number: 'CS-2026-042',
      role: 'PLAYER',
    };
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">User Profile</h1>
        <p className="text-sm text-gray-400">Account identity and role authorization</p>
      </div>

      <div className="glass-panel rounded-2xl p-6 border border-gray-800 space-y-6">
        <div className="flex items-center gap-4 border-b border-gray-800 pb-6">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-gray-950 font-black text-2xl shadow-lg shadow-emerald-500/20">
            {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">{user.name || 'Hunter User'}</h2>
            <p className="text-xs text-gray-400">{user.email || 'user@huntscape.edu'}</p>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-3 py-0.5 text-xs font-semibold text-emerald-400">
              <Shield className="h-3.5 w-3.5" />
              ROLE: {user.role || 'PLAYER'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
            <span className="text-gray-500 font-medium block">Registration Number</span>
            <span className="text-sm font-semibold text-white mt-1 block">
              {user.registration_number || 'REG-UNASSIGNED'}
            </span>
          </div>

          <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4">
            <span className="text-gray-500 font-medium block">Account UUID</span>
            <span className="text-xs font-mono text-gray-300 mt-1 block truncate">
              {user.id || '00000000-0000-0000-0000-000000000000'}
            </span>
          </div>
        </div>

        {/* RLS Security Guard Info */}
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-4 text-xs text-purple-300 flex items-start gap-3">
          <Lock className="h-5 w-5 shrink-0 text-purple-400 mt-0.5" />
          <div>
            <strong className="font-bold block text-white mb-0.5">
              Role Promotion Protection Active
            </strong>
            Row Level Security (RLS) policies prevent self-promotion. Updating your role to <code className="text-purple-300 bg-purple-950 px-1 rounded">ADMIN</code> in client code or database writes will be rejected by Supabase security policies unless listed in <code className="text-purple-300 bg-purple-950 px-1 rounded">admin_users</code>.
          </div>
        </div>
      </div>
    </div>
  );
}
