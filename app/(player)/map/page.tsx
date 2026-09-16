import { getPlayerCheckpointsAction } from '@/lib/actions/checkpoint';
import MapClient from './MapClient';

export default async function PlayerMapPage() {
  const res = await getPlayerCheckpointsAction();
  const checkpoints = res.success ? (res.checkpoints || []) : [];
  const currentTarget = res.success ? (res.currentTarget || null) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">HUD Tactical Map</h1>
        <p className="text-sm text-gray-400">Scan campus landmarks and physically investigate identified anomalies.</p>
      </div>

      <MapClient 
        checkpoints={checkpoints} 
        currentTarget={currentTarget}
      />
    </div>
  );
}
