'use client';
import { useEffect, useState } from 'react';
import { ref, onValue } from 'firebase/database';
import { db } from '@/firebase/config';
import { GameState } from '@/types/game';

export function useGameState() {
  const [game, setGame] = useState<(GameState & { _moneyDeltas?: Record<string, number> }) | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const gameRef = ref(db, 'game');
    const unsub = onValue(gameRef, (snap) => {
      setGame(snap.val());
      setLoading(false);
    }, () => {
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return { game, loading };
}
