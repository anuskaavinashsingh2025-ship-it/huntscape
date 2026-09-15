import { Plus, Clock } from 'lucide-react';
import { logAdminAction } from '@/lib/actions/audit';
import { createClient } from '@/lib/supabase/server';

export default async function AdminLogsPage() {
  const supabase = await createClient();
  const { data: logsData } = await supabase
    .from('audit_logs')
    .select(`
      id,
      action,
      target_type,
      target_id,
      metadata,
      created_at,
      admin_user_id,
      profiles:admin_user_id (
        name,
        registration_number
      )
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  const logs: any[] = logsData || [];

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
          {logs.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-xs">
              No audit records logged yet.
            </div>
          ) : (
            logs.map((log: any) => (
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
                  <div className="text-gray-300 font-medium">
                    {log.profiles?.name || log.admin_user_id || 'System'}
                  </div>
                  <div className="text-gray-500 text-[10px] flex items-center gap-1 sm:justify-end mt-0.5">
                    <Clock className="h-3 w-3" />
                    {new Date(log.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
