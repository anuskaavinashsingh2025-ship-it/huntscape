import { ScrollText, Shield, Plus, Clock, Terminal } from 'lucide-react';
import { logAdminAction } from '@/lib/actions/audit';

export default async function AdminLogsPage() {
  // Demo audit log records for Phase 1 preview
  const demoLogs = [
    {
      id: 'log-1',
      admin_user: 'admin@huntscape.edu',
      action: 'SYSTEM_INITIALIZATION',
      target_type: 'SYSTEM',
      target_id: 'PHASE_1_INIT',
      created_at: new Date().toISOString(),
      metadata: { note: 'Database schema and RLS policies created' },
    },
    {
      id: 'log-2',
      admin_user: 'admin@huntscape.edu',
      action: 'EVENT_CONFIG_UPDATE',
      target_type: 'EVENT_CONFIG',
      target_id: 'CONFIG_DEFAULT',
      created_at: new Date(Date.now() - 3600000).toISOString(),
      metadata: { max_teams: 40, num_challenges: 240 },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Audit Logs</h1>
          <p className="text-sm text-gray-400">Server-side recorded audit trail for organizer actions</p>
        </div>

        <form action={async () => {
          'use server';
          await logAdminAction({
            action: 'MANUAL_TEST_LOG',
            targetType: 'TEST_AUDIT',
            targetId: 'TEST_001',
            metadata: { timestamp: new Date().toISOString() }
          });
        }}>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-purple-500 transition-all shadow-md shadow-purple-600/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Test Audit Record
          </button>
        </form>
      </div>

      <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/20 space-y-4">
        <div className="flex items-center justify-between text-xs font-semibold text-gray-400 border-b border-gray-800 pb-3">
          <span>Action & Target</span>
          <span>Admin / Timestamp</span>
        </div>

        <div className="space-y-3">
          {demoLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-gray-800 bg-gray-950/60 p-4 text-xs gap-3 hover:border-purple-500/30 transition-all"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-purple-400 bg-purple-950/80 px-2 py-0.5 rounded border border-purple-500/30">
                    {log.action}
                  </span>
                  <span className="text-gray-300 font-mono">
                    [{log.target_type}: {log.target_id}]
                  </span>
                </div>
                <div className="text-gray-400 text-[11px] font-mono">
                  Metadata: {JSON.stringify(log.metadata)}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-gray-300 font-medium">{log.admin_user}</div>
                <div className="text-gray-500 text-[10px] flex items-center gap-1 sm:justify-end mt-0.5">
                  <Clock className="h-3 w-3" />
                  {new Date(log.created_at).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
