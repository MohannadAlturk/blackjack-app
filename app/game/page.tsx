'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlayerName, PLAYER_NAMES } from '@/types/game';
import { GameTable } from '@/components/GameTable';

export default function GamePage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState<PlayerName | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem('blackjack_player') as PlayerName | null;
    if (!stored || !PLAYER_NAMES.includes(stored)) {
      router.replace('/');
      return;
    }
    setPlayerName(stored);
  }, [router]);

  if (!playerName) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-950">
        <div className="text-white animate-pulse">Laden...</div>
      </div>
    );
  }

  return <GameTable playerName={playerName} />;
}
