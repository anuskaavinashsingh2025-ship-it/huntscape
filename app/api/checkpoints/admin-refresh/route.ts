import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Helper to check admin role
async function checkAdmin(supabase: any) {
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return false;

  const [{ data: profile }, { data: adminRecord }] = await Promise.all([
    supabase
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .maybeSingle(),
    supabase
      .from('admin_users')
      .select('active')
      .eq('user_id', authData.user.id)
      .maybeSingle(),
  ]);

  return profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
}

export async function GET() {
  const supabase = await createClient();
  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
  }

  const { data, error } = await supabase
    .from('map_checkpoints')
    .select('*')
    .order('display_order', { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, checkpoints: data });
}
