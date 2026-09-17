'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';
import { validateRegistrationNumber } from '@/lib/validation';

export async function signInWithEmail(formData: FormData): Promise<void> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return;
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

  // Fetch profile and admin status concurrently to redirect based on role
  const [{ data: profile }, { data: adminRecord }] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle(),
    supabase.from('admin_users').select('active').eq('user_id', data.user.id).maybeSingle(),
  ]);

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
  const rawRegistrationNumber = (formData.get('registration_number') as string) || '';
  // Public signup always creates a PLAYER. ADMIN accounts are only ever granted
  // through the controlled admin_users allowlist (handled by the DB trigger
  // handle_new_user), never from a client-supplied role. Do not trust form input.
  const role = 'PLAYER';

  if (!email || !password || !name) {
    return { error: 'All fields are required.' };
  }

  // Validate Registration Number (2 digits 21-26, 3 letters, 4 numbers)
  const validation = validateRegistrationNumber(rawRegistrationNumber);
  if (!validation.isValid) {
    return { error: validation.error || 'Invalid registration number.' };
  }
  const registration_number = validation.normalized;

  const supabase = await createClient();

  // Server-side check for duplicate registration number in Supabase profiles
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id, registration_number')
    .eq('registration_number', registration_number)
    .maybeSingle();

  if (existingProfile) {
    return { error: `Registration number ${registration_number} is already registered to another user.` };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, registration_number, role } },
  });

  if (error) {
    console.error('Sign up error:', error.message);
    return { error: error.message };
  }

  if (data.user) {
    try {
      const admin = createAdminClient();
      await admin.from('profiles').upsert({
        id: data.user.id,
        name,
        registration_number,
        role,
        updated_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn('Could not auto-provision profile on signup:', e);
    }
  }

  // The database trigger `on_auth_user_created` (running as SECURITY DEFINER)
  // also attempts to insert into `public.profiles` if configured.

  // Public signup always creates a PLAYER, so route to the player dashboard.
  redirect('/dashboard');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
