import { createClient } from '@/lib/supabase/server';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  ScrollText,
  Settings,
  ShieldCheck,
  Users
} from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  const supabase = await createClient();

  // Concurrently fetch dynamic database counts and active event details
  const [
    { count: teamCount },
    { count: memberCount },
    // { count: checkpointCount },
    { data: activeEvent }
  ] = await Promise.all([
    supabase.from('teams').select('*', { count: 'exact', head: true }),
    supabase.from('team_members').select('*', { count: 'exact', head: true }),
    // supabase.from('map_checkpoints').select('*', { count: 'exact', head: true }),
    supabase.from('events').select('*').limit(1).maybeSingle(),
  ]);

  const checkpointCount = 6; // it's predefined to be 6

  const teamsJoined = teamCount ?? 0;
  const totalOperatives = memberCount ?? 0;
  const activeCheckpoints = checkpointCount ?? 0;
  const eventStatus = activeEvent?.status || 'REGISTRATION_OPEN';
  const eventTitle = activeEvent?.name || 'HUNTSCAPE CAMPUS 2026';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-r from-purple-950/50 via-gray-900 to-gray-950 p-6 md:p-8 backdrop-blur-xl shadow-xl">
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/40 bg-purple-500/15 px-3 py-1 text-xs font-bold text-purple-300 mb-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              ADMIN ALLOWLIST AUTHORIZED
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Organizer Command Overview
            </h1>
            <p className="mt-1 text-sm text-gray-400">
              {eventTitle} &bull; System Monitoring & Controls
            </p>
          </div>

          <div className="flex items-center gap-3 bg-gray-950/90 border border-purple-500/30 rounded-xl px-4 py-3 shrink-0">
            <div className="h-3 w-3 rounded-full bg-emerald-400 animate-ping" />
            <div>
              <div className="text-[10px] uppercase font-bold text-gray-400">Security State</div>
              <div className="text-xs font-bold text-emerald-400">RLS POLICIES ENFORCED</div>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row (2 balanced cards as requested) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/admin/teams"
          className="glass-card-admin rounded-2xl p-5 border border-purple-500/20 hover:border-purple-500/50 transition-all group block relative overflow-hidden"
        >
          <div className="flex items-center justify-between text-gray-400 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider group-hover:text-purple-300 transition-colors">
              Registered Teams
            </span>
            <div className="h-8 w-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 group-hover:scale-110 transition-transform">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white">
            <span>{teamsJoined}</span>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-[11px] text-gray-400">
              {totalOperatives} total operative{totalOperatives === 1 ? '' : 's'} registered
            </p>
            <span className="text-[11px] font-bold text-purple-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Manage Teams <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        </Link>

        <Link
          href="/admin/checkpoints"
          className="glass-card-admin rounded-2xl p-5 border border-emerald-500/20 hover:border-emerald-500/50 transition-all group block relative overflow-hidden"
        >
          <div className="flex items-center justify-between text-gray-400 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider group-hover:text-emerald-300 transition-colors">
              Checkpoints
            </span>
            <div className="h-8 w-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
              <MapPin className="h-4 w-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white flex items-baseline gap-2">
            <span>{activeCheckpoints}</span>
            <span className="text-sm font-semibold text-emerald-400 font-mono">ACTIVE</span>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-[11px] text-gray-400">
              {/* @ts-ignore */}
              {activeCheckpoints === 0 ? 'Configure campus checkpoints' : 'On-site verification stations'}
            </p>
            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Configure <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        </Link>
      </div>

      {/* Quick Admin Actions & Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 backdrop-blur-md flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Settings className="h-4 w-4 text-purple-400" />
              Event Configuration Controls
            </h3>
            <div className="space-y-3 text-xs text-gray-300">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-950/60 border border-gray-800">
                <span>Event Lifecycle Stage:</span>
                <span className="font-bold text-purple-400 font-mono">{eventStatus}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-950/60 border border-gray-800">
                <span>Max Team Members:</span>
                <span className="font-bold text-white">4 Members</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-950/60 border border-gray-800">
                <span>Leaderboard Visibility:</span>
                <span className="font-bold text-emerald-400 font-mono">ENABLED</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-800/80 flex items-center gap-3">
            <Link
              href="/admin/teams"
              className="flex-1 text-center rounded-xl bg-gray-800/80 hover:bg-gray-800 border border-gray-700 px-3 py-2 text-xs font-bold text-gray-300 hover:text-white transition-all"
            >
              Squad Registry
            </Link>
            <Link
              href="/admin/verify"
              className="flex-1 text-center rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 px-3 py-2 text-xs font-bold text-purple-300 hover:text-white transition-all"
            >
              Verify Teams
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 backdrop-blur-md flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-emerald-400" />
              Admin Action Audit Logger
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">
              Every administrative operation (manual unlock, challenge reassignment, penalty issue, checkpoint verification) is recorded with full audit telemetry into the <code className="text-purple-300 bg-purple-950 px-1 rounded font-mono">audit_logs</code> table.
            </p>
          </div>
          <div className="pt-4 border-t border-gray-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <div className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>Realtime Audit Trail</span>
            </div>
            <Link
              href="/admin/logs"
              className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500 transition-all shadow-md shadow-purple-600/20"
            >
              Open Audit Log Viewer
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
