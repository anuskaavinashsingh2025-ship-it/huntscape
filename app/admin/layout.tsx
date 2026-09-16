import Navbar from '@/components/Navbar';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateUserProfile } from '@/lib/supabase/profile';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect('/login?redirect=/admin');
  }

  const [profile, { data: adminRecord }] = await Promise.all([
    getOrCreateUserProfile(authData.user),
    supabase
      .from('admin_users')
      .select('active')
      .eq('user_id', authData.user.id)
      .maybeSingle(),
  ]);

  const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);

  if (!isAdmin) {
    redirect('/dashboard?error=unauthorized_admin_access');
  }

  const user = profile;

  // Reject unauthenticated access and redirect to login
  if (!user) {
    redirect('/login?redirect=/admin');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050811] text-gray-100 selection:bg-purple-500 selection:text-white">
      <Navbar user={user} />

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-6 md:gap-8">
        <AdminSidebar />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
