// Client-side team-size fallback. The authoritative limit lives in
// public.event_config.max_team_size and is enforced by the SECURITY DEFINER
// trigger public.check_team_membership_limits (row-locked, race-safe). Keep
// this in sync with the DB default; server actions still return the value
// resolved from the DB, so the trigger + this constant match.
export const MAX_TEAM_SIZE = 5;
