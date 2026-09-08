import Navbar from '@/components/Navbar';
import PlayerSidebar from '@/components/player/PlayerSidebar';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';

export default async function PlayerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
        user = profile || { email: data.user.email, role: 'PLAYER' };
      }
    }
  }

  // Fallback demo user if neither is present so layout renders smoothly
  if (!user) {
    user = {
      name: 'Player Hunter',
      email: 'player@huntscape.edu',
      role: 'PLAYER',
    };
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-gray-100 selection:bg-emerald-500 selection:text-gray-950">
      <Navbar user={user} />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-8">
        <PlayerSidebar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
