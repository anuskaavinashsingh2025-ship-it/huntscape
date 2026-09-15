import { ShieldCheck, Users, Target, MapPin, Activity, Settings, ScrollText, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

export default function AdminDashboard() {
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
              HUNTSCAPE Event Control & System Monitoring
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

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card-admin rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-400 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Registered Teams</span>
            <Users className="h-4 w-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-white">0 / 40</div>
          <p className="text-[11px] text-gray-500 mt-1">Maximum 40 teams quota</p>
        </div>

        <div className="glass-card-admin rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-400 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Challenges Pool</span>
            <Target className="h-4 w-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-white">240</div>
          <p className="text-[11px] text-gray-500 mt-1">Initial challenge assignment capacity</p>
        </div>

        <div className="glass-card-admin rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-400 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Checkpoints</span>
            <MapPin className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">6 Active</div>
          <p className="text-[11px] text-gray-500 mt-1">On-site verification checkpoints</p>
        </div>

        <div className="glass-card-admin rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-400 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider">Audit Security</span>
            <ScrollText className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-white">Active</div>
          <p className="text-[11px] text-gray-500 mt-1">Logging server-side admin actions</p>
        </div>
      </div>

      {/* Quick Admin Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 backdrop-blur-md">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <Settings className="h-4 w-4 text-purple-400" />
            Event Configuration Controls
          </h3>
          <div className="space-y-3 text-xs text-gray-300">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-950/60 border border-gray-800">
              <span>Event Lifecycle Stage:</span>
              <span className="font-bold text-purple-400">REGISTRATION_OPEN</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-950/60 border border-gray-800">
              <span>Max Team Members:</span>
              <span className="font-bold text-white">4 Members</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-950/60 border border-gray-800">
              <span>Leaderboard Visibility:</span>
              <span className="font-bold text-emerald-400">ENABLED</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-6 backdrop-blur-md">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-emerald-400" />
            Admin Action Audit Logger
          </h3>
          <p className="text-xs text-gray-400 leading-relaxed mb-4">
            Every administrative operation (manual unlock, challenge reassignment, penalty issue) is audited into the <code className="text-purple-300 bg-purple-950 px-1 rounded">audit_logs</code> table.
          </p>
          <Link
            href="/admin/logs"
            className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500 transition-all shadow-md shadow-purple-600/20"
          >
            Open Audit Log Viewer
          </Link>
        </div>
      </div>
    </div>
  );
}
