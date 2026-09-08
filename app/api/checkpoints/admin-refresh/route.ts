import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';

// Helper to check admin role
async function checkAdmin(supabase: any, demoCookieValue?: string) {
  if (demoCookieValue) {
    try {
      const user = JSON.parse(demoCookieValue);
      return user.role === 'ADMIN';
    } catch {
      return false;
    }
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return false;

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .single();

  const { data: adminRecord } = await supabase
    .from('admin_users')
    .select('active')
    .eq('user_id', authData.user.id)
    .single();

  return profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
}

export async function GET() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    const isAdmin = await checkAdmin(null, demoCookie?.value);
    if (!isAdmin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const checkpointsCookie = cookieStore.get('huntscape_demo_checkpoints');
    if (!checkpointsCookie) {
      return NextResponse.json({
        success: true,
        checkpoints: [
          { id: 'mc-sjt', label: 'SJT (Silver Jubilee Tower)', latitude: 12.9710, longitude: 79.1637, distortion_description: 'Anomalous magnetic reading on SJT Ground Floor near the elevator shafts.', challenge_id: 'c-cipher', display_order: 1, active: true },
          { id: 'mc-tt', label: 'TT (Technology Tower)', latitude: 12.9695, longitude: 79.1572, distortion_description: 'Optical interference and localized heat anomalies near the central circular atrium.', challenge_id: 'c-packets', display_order: 2, active: true },
          { id: 'mc-netaji', label: 'Netaji Auditorium', latitude: 12.9692, longitude: 79.1559, distortion_description: 'Vocal frequencies shifted +30Hz inside the main entrance lobby.', challenge_id: 'c-stego', display_order: 3, active: true },
          { id: 'mc-mb', label: 'MB (Main Building)', latitude: 12.9698, longitude: 79.1558, distortion_description: 'Slight time dilation (approx. 4 seconds) reported at the old clocktower entrance.', challenge_id: 'c-reversing', display_order: 4, active: true },
          { id: 'mc-chith', label: 'Chith Vihar Garden', latitude: 12.9702, longitude: 79.1594, distortion_description: 'Shadows appearing to bend toward the central fountain in non-aligned directions.', challenge_id: 'c-sql', display_order: 5, active: true },
          { id: 'mc-gdnaidu', label: 'GD Naidu Hall', latitude: 12.9705, longitude: 79.1578, distortion_description: 'Continuous white noise overlay on radio frequencies near the seminar rooms.', challenge_id: 'c-extraction', display_order: 6, active: true }
        ]
      });
    }
    try {
      return NextResponse.json({ success: true, checkpoints: JSON.parse(checkpointsCookie.value) });
    } catch {
      return NextResponse.json({ success: false, error: 'Parse error' }, { status: 500 });
    }
  }

  // --- LIVE SUPABASE ---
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
