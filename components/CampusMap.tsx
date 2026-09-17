'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Compass, Target } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

interface Checkpoint {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  distortion_description?: string;
  verified?: boolean;
  failed?: boolean;
  isCurrentTarget?: boolean;
}

interface CampusMapProps {
  checkpoints: Checkpoint[];
}

// Inner control component using Leaflet's useMap hook
function MapHUDControls({ center, targetCoords }: { center: [number, number]; targetCoords?: [number, number] | null }) {
  const map = useMap();

  return (
    <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5 pointer-events-auto">
      <button
        type="button"
        title="Recenter on VIT Campus"
        onClick={() => map.flyTo(center, 16, { duration: 0.6 })}
        className="glass-panel px-2.5 py-1.5 rounded-xl border border-cyan-500/30 bg-slate-950/80 hover:bg-cyan-950/40 text-[10px] font-bold text-cyan-300 hover:text-cyan-200 transition-all flex items-center gap-1.5 shadow-lg shadow-cyan-950/40 cursor-pointer backdrop-blur-md"
      >
        <Compass className="h-3.5 w-3.5 text-cyan-400" />
        <span>Recenter</span>
      </button>

      {targetCoords && (
        <button
          type="button"
          title="Focus Assigned Target"
          onClick={() => map.flyTo(targetCoords, 17, { duration: 0.6 })}
          className="glass-panel px-2.5 py-1.5 rounded-xl border border-amber-500/40 bg-slate-950/80 hover:bg-amber-950/40 text-[10px] font-bold text-amber-300 hover:text-amber-200 transition-all flex items-center gap-1.5 shadow-lg shadow-amber-950/40 animate-pulse cursor-pointer backdrop-blur-md"
        >
          <Target className="h-3.5 w-3.5 text-amber-400" />
          <span>Focus Target</span>
        </button>
      )}
    </div>
  );
}

export default function CampusMap({ checkpoints }: CampusMapProps) {
  // Center on VIT Vellore campus (centered between Anna Aud and MG Block)
  const vitVelloreCenter: [number, number] = [12.9710, 79.1618];
  
  // Generous boundary encompassing VIT Vellore campus with comfortable panning buffer
  // [Southwest [latMin, lonMin], Northeast [latMax, lonMax]]
  const campusBounds: [[number, number], [number, number]] = [
    [12.9580, 79.1480], // SW
    [12.9820, 79.1780], // NE
  ];

  const activeTargetCheckpoint = checkpoints.find(c => c.isCurrentTarget && !c.verified);
  const targetCoords: [number, number] | null = activeTargetCheckpoint
    ? [activeTargetCheckpoint.latitude, activeTargetCheckpoint.longitude]
    : null;

  useEffect(() => {
    // Standard Leaflet image fix (runs only on client side)
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
      iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    });
  }, []);

  // Glowing Cyberpunk custom icons using Leaflet divIcon
  const getMarkerIcon = (verified: boolean, isCurrentTarget: boolean, failed: boolean) => {
    // Failed takes priority: a failed checkpoint was verified, but must read RED.
    if (failed) {
      return L.divIcon({
        className: 'custom-cyber-marker',
        html: `
          <div class="relative flex items-center justify-center h-8 w-8">
            <div class="relative h-4.5 w-4.5 rounded-full border-2 border-red-300 bg-red-500 shadow-[0_0_14px_rgba(239,68,68,0.9)]"></div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -10]
      });
    }

    if (verified) {
      return L.divIcon({
        className: 'custom-cyber-marker',
        html: `
          <div class="relative flex items-center justify-center h-8 w-8">
            <div class="relative h-4.5 w-4.5 rounded-full border-2 border-emerald-300 bg-emerald-500 shadow-[0_0_14px_rgba(16,185,129,0.9)]"></div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -10]
      });
    }

    if (isCurrentTarget) {
      // High-visibility target beacon with animated radar ping
      return L.divIcon({
        className: 'custom-cyber-marker',
        html: `
          <div class="relative flex items-center justify-center h-10 w-10">
            <div class="absolute h-9 w-9 rounded-full bg-amber-400/30 animate-ping"></div>
            <div class="absolute h-6 w-6 rounded-full bg-amber-400/40 animate-pulse"></div>
            <div class="relative h-5 w-5 rounded-full border-2 border-amber-200 bg-amber-400 shadow-[0_0_20px_rgba(245,158,11,1)] flex items-center justify-center">
              <div class="h-1.5 w-1.5 rounded-full bg-slate-950"></div>
            </div>
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -12]
      });
    }

    // Default / Other milestone
    return L.divIcon({
      className: 'custom-cyber-marker',
      html: `
        <div class="relative flex items-center justify-center h-8 w-8 opacity-65">
          <div class="relative h-4 w-4 rounded-full border border-cyan-500/40 bg-slate-900 shadow-[0_0_8px_rgba(0,240,255,0.25)]"></div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -10]
    });
  };

  return (
    <div className="relative h-[480px] w-full rounded-2xl overflow-hidden border border-cyan-500/20 shadow-[0_0_30px_rgba(0,240,255,0.05)] bg-[#050811]">
      {/* HUD scanline overlay for map */}
      <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/5 via-transparent to-cyan-500/5 pointer-events-none z-10" />

      <MapContainer
        center={targetCoords || vitVelloreCenter}
        zoom={16}
        minZoom={14}
        maxZoom={18}
        maxBounds={campusBounds}
        maxBoundsViscosity={0.3}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <MapHUDControls center={vitVelloreCenter} targetCoords={targetCoords} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="map-tiles-dark" // CSS filter will dark-mode this
        />

        {checkpoints.map((checkpoint) => (
          <Marker
            key={checkpoint.id}
            position={[checkpoint.latitude, checkpoint.longitude]}
            icon={getMarkerIcon(!!checkpoint.verified, !!checkpoint.isCurrentTarget, !!checkpoint.failed)}
          >
            <Popup className="cyber-leaflet-popup">
              <div className="space-y-1.5 p-1 font-sans text-xs bg-slate-950 text-gray-200 min-w-[170px]">
                <div className="flex items-center justify-between border-b border-gray-800 pb-1">
                  <span className="font-bold text-white uppercase tracking-wide">
                    {checkpoint.label}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                    checkpoint.failed
                      ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                      : checkpoint.verified
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : checkpoint.isCurrentTarget
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                      : 'bg-gray-900 text-gray-400 border border-gray-800'
                  }`}>
                    {checkpoint.failed ? 'Failed' : checkpoint.verified ? 'Verified' : checkpoint.isCurrentTarget ? 'Active Target' : 'Investigate'}
                  </span>
                </div>

                {checkpoint.isCurrentTarget && !checkpoint.verified && (
                  <div className="p-1 rounded bg-amber-500/10 border border-amber-500/30 text-[9px] text-amber-300 font-bold flex items-center gap-1">
                    <span>🎯</span> ACTIVE WAYPOINT: Proceed here!
                  </div>
                )}
                
                {checkpoint.distortion_description && (
                  <p className="text-[10px] text-gray-400 leading-relaxed italic">
                    "{checkpoint.distortion_description}"
                  </p>
                )}
                
                <div className="text-[8px] font-mono text-gray-600 pt-1">
                  Coords: {checkpoint.latitude.toFixed(5)}, {checkpoint.longitude.toFixed(5)}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Styled Map Legend Overlay */}
      <div className="absolute bottom-4 left-4 z-[400] glass-panel p-3 border border-cyan-500/10 rounded-xl space-y-1.5 text-[9px] font-bold uppercase tracking-wider text-gray-400 shadow-md">
        <div className="text-[10px] text-white border-b border-gray-800 pb-1 mb-1">Legend</div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#00f0ff] animate-pulse" />
          <span>Active Checkpoint</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
          <span>Verified Arrival</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
          <span>Failed Checkpoint</span>
        </div>
      </div>
    </div>
  );
}
