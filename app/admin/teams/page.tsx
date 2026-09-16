import { getAllTeamsWithMembersAction } from '@/lib/actions/team';
import AdminTeamsClient from './AdminTeamsClient';

export const dynamic = 'force-dynamic';

export default async function AdminTeamsPage() {
  const res = await getAllTeamsWithMembersAction();
  const teams = res.success ? (res.teams || []) : [];

  return <AdminTeamsClient initialTeams={teams} />;
}
