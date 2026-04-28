'use client';
import { useEffect, useState } from 'react';
import { ref, onValue } from 'firebase/database';
import { db } from '@/firebase/config';
import { PlayersData } from '@/types/game';

export function usePlayersData() {
  const [players, setPlayers] = useState<PlayersData | null>(null);

  useEffect(() => {
    const playersRef = ref(db, 'players');
    const unsub = onValue(playersRef, (snap) => {
      setPlayers(snap.val() ?? {});
    }, () => {
      setPlayers({} as PlayersData);
    });
    return () => unsub();
  }, []);

  return players;
}
