import { 
  getAdminCheckpointsAction, 
  getChallengesAction, 
  getTeamsAction 
} from '@/lib/actions/checkpoint';
import AdminCheckpointsControlClient from './AdminCheckpointsControlClient';

export default async function AdminCheckpointsPage() {
  const [checkpointsRes, challengesRes, teamsRes] = await Promise.all([
    getAdminCheckpointsAction(),
    getChallengesAction(),
    getTeamsAction()
  ]);

  const checkpoints = checkpointsRes.success ? (checkpointsRes.checkpoints || []) : [];
  const challenges = challengesRes.success ? (challengesRes.challenges || []) : [];
  const teams = teamsRes.success ? (teamsRes.teams || []) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Checkpoints & Verification Control</h1>
        <p className="text-sm text-gray-400">Add, edit, reorder checkpoints, and manually verify team physical arrivals.</p>
      </div>

      <AdminCheckpointsControlClient 
        initialCheckpoints={checkpoints}
        challenges={challenges}
        teams={teams}
      />
    </div>
  );
}
