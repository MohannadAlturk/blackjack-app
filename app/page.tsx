'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlayerName, PLAYER_NAMES } from '@/types/game';
import { usePlayersData } from '@/hooks/usePlayersData';
import { initializePlayers } from '@/firebase/gameActions';

const PLAYER_STYLE: Record<PlayerName, { border: string; glow: string; avatar: string }> = {
  Abdul:    { border: '#2563eb', glow: 'rgba(37,99,235,0.35)',    avatar: 'linear-gradient(135deg, #1d4ed8, #1e3a8a)' },
  Mohannad: { border: '#7c3aed', glow: 'rgba(124,58,237,0.35)',   avatar: 'linear-gradient(135deg, #7c3aed, #5b21b6)' },
  Ahmed:    { border: '#059669', glow: 'rgba(5,150,105,0.35)',    avatar: 'linear-gradient(135deg, #059669, #064e3b)' },
};

export default function HomePage() {
  const router = useRouter();
  const playersData = usePlayersData();
  const [selecting, setSelecting] = useState<PlayerName | null>(null);

  useEffect(() => {
    initializePlayers();
    sessionStorage.removeItem('blackjack_player');
  }, []);

  const handleSelect = async (name: PlayerName) => {
    if (selecting) return;
    setSelecting(name);
    sessionStorage.setItem('blackjack_player', name);
    await new Promise(r => setTimeout(r, 350));
    router.push('/game');
  };

  return (
    <main className="flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden"
      style={{ height: '100dvh', background: 'radial-gradient(ellipse at 50% 40%, #0f4a32 0%, #072416 50%, #030f09 100%)' }}>

      {/* Felt texture */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.04]" style={{
        backgroundImage: `repeating-linear-gradient(0deg,rgba(255,255,255,.5) 0px,rgba(255,255,255,.5) 1px,transparent 1px,transparent 4px),
          repeating-linear-gradient(90deg,rgba(255,255,255,.5) 0px,rgba(255,255,255,.5) 1px,transparent 1px,transparent 4px)`,
        backgroundSize: '4px 4px',
      }} />

      {/* Decorative glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(212,175,55,0.06) 0%, transparent 70%)' }} />

      {/* Title */}
      <div className="relative z-10 flex flex-col items-center mb-10 text-center">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-2xl" style={{ color: 'rgba(212,175,55,0.6)' }}>♠</span>
          <span className="text-2xl" style={{ color: 'rgba(212,175,55,0.6)' }}>♥</span>
          <span className="text-2xl" style={{ color: 'rgba(212,175,55,0.6)' }}>♦</span>
          <span className="text-2xl" style={{ color: 'rgba(212,175,55,0.6)' }}>♣</span>
        </div>
        <h1 className="text-5xl font-black tracking-tight text-white mb-1"
          style={{ textShadow: '0 0 40px rgba(212,175,55,0.3)' }}>
          BLACKJACK
        </h1>
        <div className="h-px w-40 mb-2" style={{ background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />
        <p className="text-xs tracking-[0.4em] font-bold uppercase" style={{ color: '#D4AF37' }}>
          Multiplayer Casino
        </p>
      </div>

      {/* Subtitle */}
      <p className="relative z-10 text-gray-500 text-sm mb-8 tracking-wide">Wähle deinen Platz</p>

      {/* Player cards */}
      <div className="relative z-10 flex flex-col sm:flex-row gap-4 w-full max-w-xs sm:max-w-2xl">
        {PLAYER_NAMES.map(name => {
          const data  = playersData?.[name];
          const isOnline = data?.online ?? false;
          const money    = data?.money;
          const style    = PLAYER_STYLE[name];
          const isSelecting = selecting === name;

          return (
            <button
              key={name}
              onClick={() => handleSelect(name)}
              disabled={!!selecting}
              className={`flex-1 flex flex-col items-center gap-4 p-6 rounded-2xl transition-all duration-200 disabled:opacity-70
                ${isSelecting ? 'scale-95' : 'hover:scale-105 hover:-translate-y-1'}`}
              style={{
                background: 'rgba(0,0,0,0.45)',
                border: `1px solid ${style.border}55`,
                boxShadow: isSelecting
                  ? `0 0 30px ${style.glow}, inset 0 0 20px ${style.glow}`
                  : `0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)`,
              }}
            >
              {/* Avatar */}
              <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl font-black text-white shadow-lg"
                style={{ background: style.avatar, boxShadow: `0 4px 20px ${style.glow}` }}>
                {name[0]}
              </div>

              {/* Name */}
              <div className="text-center">
                <div className="text-white text-xl font-black mb-1">{name}</div>
                {money !== undefined ? (
                  <div className="font-mono text-sm font-bold" style={{ color: '#D4AF37' }}>
                    {money.toLocaleString('de-DE')} €
                  </div>
                ) : (
                  <div className="text-gray-700 text-sm">–</div>
                )}
              </div>

              {/* Online status */}
              <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold
                ${isOnline ? 'bg-green-900/50 text-green-400' : 'bg-gray-900/50 text-gray-600'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
                {isOnline ? 'Am Tisch' : 'Offline'}
              </div>

              {isSelecting && (
                <div className="w-5 h-5 rounded-full border-2 border-t-white border-white/20 animate-spin" />
              )}
            </button>
          );
        })}
      </div>
    </main>
  );
}
