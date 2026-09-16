import { getChallengeDetailsAction } from '@/lib/actions/challenge';
import ChallengeClient from './ChallengeClient';

export default async function PlayerChallengePage() {
  const res = await getChallengeDetailsAction();
  const hasTeam = res.success ? (res.hasTeam ?? false) : false;
  const challenges = res.success ? (res.challenges || []) : [];
  const penaltyPoints = res.success ? (res.penaltyPoints || 0) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Tactical Challenge Decryptor</h1>
        <p className="text-sm text-gray-400">Decrypt coordinates parameters, submit answers, and reveal message fragments.</p>
      </div>

      <ChallengeClient 
        hasTeam={hasTeam}
        initialChallenges={challenges}
        penaltyPoints={penaltyPoints}
      />
    </div>
  );
}
