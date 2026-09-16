'use server';

import { createClient } from '@/lib/supabase/server';

export async function logAdminAction({
  action,
  targetType,
  targetId,
  metadata = {},
  adminUserId,
}: {
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  adminUserId?: string;
}) {
  try {
    const supabase = await createClient();
    let userId = adminUserId;

    // Only do full auth handshake if adminUserId was not supplied by caller
    if (!userId) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return { success: false, error: 'Unauthorized: User not logged in' };
      }

      // Verify admin privileges server-side concurrently
      const [{ data: profile }, { data: adminRecord }] = await Promise.all([
        supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('admin_users')
          .select('active')
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
      if (!isAdmin) {
        return { success: false, error: 'Forbidden: User is not an admin' };
      }

      userId = user.id;
    }

    // Fast insert without blocking roundtrip on .select().single()
    const { error } = await supabase.from('audit_logs').insert({
      admin_user_id: userId,
      action,
      target_type: targetType,
      target_id: targetId,
      metadata,
    });

    if (error) {
      console.warn('Audit log insertion warning:', error.message);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown server error';
    return { success: false, error: errorMessage };
  }
}
