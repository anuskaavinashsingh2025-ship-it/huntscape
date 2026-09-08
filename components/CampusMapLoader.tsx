'use client';

import dynamic from 'next/dynamic';
import { Compass } from 'lucide-react';

const CampusMap = dynamic(() => import('@/components/CampusMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[480px] w-full rounded-2xl border border-gray-800 bg-gray-950 flex flex-col items-center justify-center space-y-3 animate-pulse">
      <Compass className="h-10 w-10 text-cyan-500 animate-spin" />
      <span className="text-xs text-gray-500 uppercase tracking-widest font-bold">
        Calibrating Campus Map HUD...
      </span>
    </div>
  ),
});

export default CampusMap;