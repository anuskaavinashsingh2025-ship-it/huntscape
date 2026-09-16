import Navbar from '@/components/Navbar';
import PlayerSidebar from '@/components/player/PlayerSidebar';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateUserProfile } from '@/lib/supabase/profile';

export default async function PlayerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  let user = null;

  if (authData.user) {
    user = await getOrCreateUserProfile(authData.user);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-cyan-500 selection:text-black">
      <Navbar user={user} />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-6 md:gap-8">
        <PlayerSidebar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
