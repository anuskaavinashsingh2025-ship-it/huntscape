import { createAdminClient } from '@/lib/supabase/admin';
import { User } from '@supabase/supabase-js';

export interface ProfileRecord {
  id: string;
  name: string;
  email?: string;
  registration_number: string | null;
  role: 'PLAYER' | 'ADMIN';
}

/**
 * Ensures that a valid profile exists in `public.profiles` for the authenticated user.
 * If the profile does not exist (e.g. if the user was created outside normal triggers),
 * it auto-provisions one using the user's auth metadata and returns it.
 */
export async function getOrCreateUserProfile(user: User): Promise<ProfileRecord> {
  const admin = createAdminClient();

  // 1. Try reading existing profile
  const { data: profile } = await admin
    .from('profiles')
    .select('id, name, registration_number, role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile) {
    return {
      id: profile.id,
      name: profile.name,
      email: user.email,
      registration_number: profile.registration_number,
      role: (profile.role as 'PLAYER' | 'ADMIN') || 'PLAYER'
    };
  }

  // 2. Derive metadata from auth
  const rawName = user.user_metadata?.name || user.email?.split('@')[0] || 'Hunter';
  const rawReg = user.user_metadata?.registration_number?.trim();
  const registration_number = rawReg ? rawReg.toUpperCase() : null;
  // Never derive ADMIN from user-controlled auth metadata. A newly-provisioned
  // profile is always PLAYER; ADMIN is granted solely via the admin_users
  // allowlist (DB trigger handle_new_user / sync_admin_user_role).
  const role = 'PLAYER';

  // 3. Upsert into public.profiles
  const { data: newProfile, error } = await admin
    .from('profiles')
    .upsert({
      id: user.id,
      name: rawName,
      registration_number: registration_number,
      role: role,
      updated_at: new Date().toISOString()
    })
    .select('id, name, registration_number, role')
    .maybeSingle();

  if (error || !newProfile) {
    console.warn('Could not upsert profile for user', user.id, error?.message);
    return {
      id: user.id,
      name: rawName,
      email: user.email,
      registration_number: registration_number,
      role: role
    };
  }

  return {
    id: newProfile.id,
    name: newProfile.name,
    email: user.email,
    registration_number: newProfile.registration_number,
    role: (newProfile.role as 'PLAYER' | 'ADMIN') || 'PLAYER'
  };
}
