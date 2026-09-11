'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';

export async function signInWithEmail(formData: FormData): Promise<void> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    // Demo Mode handling when Supabase is not connected yet
    const cookieStore = await cookies();
    const isDemoAdmin = email.toLowerCase().includes('admin');
    const role = isDemoAdmin ? 'ADMIN' : 'PLAYER';

    cookieStore.set('huntscape_demo_user', JSON.stringify({
      id: isDemoAdmin ? '00000000-0000-0000-0000-000000000001' : '00000000-0000-0000-0000-000000000002',
      email,
      name: isDemoAdmin ? 'Organizer Admin' : 'Hunter Player',
      role,
    }), { path: '/' });

    redirect(role === 'ADMIN' ? '/admin' : '/dashboard');
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    console.error('Sign in error:', error.message);
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  // Fetch profile to redirect based on role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single();

  const { data: adminRecord } = await supabase
    .from('admin_users')
    .select('active')
    .eq('user_id', data.user.id)
    .single();

  const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);

  redirect(isAdmin ? '/admin' : '/dashboard');
}

export async function signUpUser(
  _prevState: { error?: string } | void,
  formData: FormData
): Promise<{ error?: string } | void> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const name = formData.get('name') as string;
  const registration_number = formData.get('registration_number') as string;
  const role = (formData.get('role') as string) === 'ADMIN' ? 'ADMIN' : 'PLAYER';

  if (!email || !password || !name) {
    return { error: 'All fields are required.' };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    const cookieStore = await cookies();
    cookieStore.set('huntscape_demo_user', JSON.stringify({
      id: '00000000-0000-0000-0000-000000000003',
      email,
      name,
      registration_number,
      role,
    }), { path: '/' });

    redirect(role === 'ADMIN' ? '/admin' : '/dashboard');
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, registration_number, role } },
  });

  if (error) {
    console.error('Sign up error:', error.message);
    return { error: error.message }; // e.g. "Password should be at least 6 characters."
  }

  if (data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, name, registration_number, role });
    if (role === 'ADMIN') {
      await supabase.from('admin_users').upsert({ user_id: data.user.id, email, active: true });
    }
  }

  redirect(role === 'ADMIN' ? '/admin' : '/dashboard');
}



export async function setDemoUserRole(role: 'PLAYER' | 'ADMIN') {
  const cookieStore = await cookies();
  cookieStore.set('huntscape_demo_user', JSON.stringify({
    id: role === 'ADMIN' ? '00000000-0000-0000-0000-000000000001' : '00000000-0000-0000-0000-000000000002',
    email: role === 'ADMIN' ? 'admin@huntscape.edu' : 'player@huntscape.edu',
    name: role === 'ADMIN' ? 'Campus Admin' : 'Lead Hunter',
    registration_number: role === 'ADMIN' ? 'ADM-99' : 'CS-2026-042',
    role,
  }), { path: '/' });

  redirect(role === 'ADMIN' ? '/admin' : '/dashboard');
}

export async function signOut() {
  const cookieStore = await cookies();
  cookieStore.delete('huntscape_demo_user');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  redirect('/login');
}
