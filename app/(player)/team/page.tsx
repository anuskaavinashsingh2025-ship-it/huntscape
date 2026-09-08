import { getTeamDetailsAction } from '@/lib/actions/team';
import TeamDashboardClient from './TeamDashboardClient';

export default async function PlayerTeamPage() {
  const res = await getTeamDetailsAction();
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Team Management</h1>
        <p className="text-sm text-gray-400">Manage squad members and copy invite codes</p>
      </div>

      <TeamDashboardClient initialData={res} />
    </div>
  );
}
