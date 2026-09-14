'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default Leaflet icon paths (fallback in case custom icons fail)
useEffect; // avoid unused warning, we will run side effect inside useEffect

interface Checkpoint {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  distortion_description?: string;
  verified?: boolean;
}
interface CampusMapProps {
  checkpoints: Checkpoint[];
}

export default function CampusMap({ checkpoints }: CampusMapProps) {
  // Center on VIT Vellore campus coordinates
  const vitVelloreCenter: [number, number] = [12.9692, 79.1559];
  // ponytail: rough box around campus — tune [SW, NE] if it clips a checkpoint or lets you wander off VIT
  const campusBounds: [[number, number], [number, number]] = [
    [12.9655, 79.1520], // SW
    [12.9730, 79.1600], // NE
  ];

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
  const getMarkerIcon = (verified: boolean) => {
    const colorHex = verified ? '#10b981' : '#00f0ff'; // Emerald vs Cyan
    const glowClass = verified ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)]' : 'bg-cyan-400 shadow-[0_0_12px_rgba(0,240,255,0.8)] animate-pulse';
    const borderClass = verified ? 'border-emerald-300' : 'border-cyan-300';
    const pingClass = verified ? 'hidden' : 'absolute h-6 w-6 rounded-full bg-cyan-400/40 animate-ping';

    return L.divIcon({
      className: 'custom-cyber-marker',
      html: `
        <div class="relative flex items-center justify-center h-8 w-8">
          <div class="${pingClass}"></div>
          <div class="relative h-4.5 w-4.5 rounded-full border-2 ${borderClass} ${glowClass}"></div>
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
        center={vitVelloreCenter}
        zoom={16}
        minZoom={15}
        maxBounds={campusBounds}
        maxBoundsViscosity={1.0}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="map-tiles-dark" // CSS filter will dark-mode this
        />

        {checkpoints.map((checkpoint) => (
          <Marker
            key={checkpoint.id}
            position={[checkpoint.latitude, checkpoint.longitude]}
            icon={getMarkerIcon(!!checkpoint.verified)}
          >
            <Popup className="cyber-leaflet-popup">
              <div className="space-y-1.5 p-1 font-sans text-xs bg-slate-950 text-gray-200 min-w-[160px]">
                <div className="flex items-center justify-between border-b border-gray-800 pb-1">
                  <span className="font-bold text-white uppercase tracking-wide">
                    {checkpoint.label}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                    checkpoint.verified 
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                      : 'bg-cyan-500/10 text-cyan border border-cyan-500/20'
                  }`}>
                    {checkpoint.verified ? 'Verified' : 'Investigate'}
                  </span>
                </div>
                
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
      </div>
    </div>
  );
}
