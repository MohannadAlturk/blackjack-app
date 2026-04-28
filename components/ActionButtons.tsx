'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { PlayerName } from '@/types/game';
import { playerHit, playerStand, playerDouble } from '@/firebase/gameActions';
import { sounds } from '@/lib/sounds';

interface ActionButtonsProps {
  playerName: PlayerName;
  currentMoney: number;
  currentBet: number;
  cardCount: number;
  handValue: number;
}

export function ActionButtons({ playerName, currentMoney, currentBet, cardCount, handValue }: ActionButtonsProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const canDouble = cardCount === 2 && currentBet * 2 <= currentMoney;

  const handle = async (action: 'hit' | 'stand' | 'double') => {
    if (loading) return;
    setLoading(action);
    try {
      if (action === 'hit')    { sounds.card(); await playerHit(playerName); }
      if (action === 'stand')  { await playerStand(playerName); }
      if (action === 'double') { sounds.card(); await playerDouble(playerName, currentMoney); }
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-3"
    >
      {/* Hand value indicator */}
      <div className="flex items-center gap-2 px-4 py-1.5 rounded-full"
        style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.1)' }}>
        <span className="text-gray-500 text-xs uppercase tracking-wider">Hand</span>
        <span className={`text-xl font-black ${
          handValue > 21 ? 'text-red-500' : handValue === 21 ? 'text-yellow-400' : 'text-white'
        }`}>
          {handValue}
        </span>
        {handValue === 21 && <span className="text-yellow-400 text-xs font-bold">PERFECT!</span>}
      </div>

      {/* Buttons */}
      <div className="flex gap-3">
        {/* STAND */}
        <button
          onClick={() => handle('stand')}
          disabled={!!loading}
          className="flex flex-col items-center gap-0.5 px-7 py-3 rounded-xl font-black text-white text-lg disabled:opacity-50 transition-all active:translate-y-0.5"
          style={{
            background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
            boxShadow: loading ? '0 2px 0 #7f1d1d' : '0 5px 0 #7f1d1d, 0 7px 14px rgba(0,0,0,0.4)',
          }}
        >
          {loading === 'stand' ? '...' : 'STAND'}
        </button>

        {/* HIT */}
        <button
          onClick={() => handle('hit')}
          disabled={!!loading}
          className="flex flex-col items-center gap-0.5 px-14 py-3 rounded-xl font-black text-white text-lg disabled:opacity-50 transition-all active:translate-y-0.5"
          style={{
            background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
            boxShadow: loading ? '0 2px 0 #14532d' : '0 5px 0 #14532d, 0 7px 14px rgba(0,0,0,0.4)',
          }}
        >
          {loading === 'hit' ? '...' : 'HIT'}
        </button>

        {/* DOUBLE */}
        {canDouble && (
          <button
            onClick={() => handle('double')}
            disabled={!!loading}
            className="flex flex-col items-center gap-0.5 px-5 py-3 rounded-xl font-black text-black text-lg disabled:opacity-50 transition-all active:translate-y-0.5"
            style={{
              background: 'linear-gradient(180deg, #FFD700 0%, #D4AF37 100%)',
              boxShadow: loading ? '0 2px 0 #92700a' : '0 5px 0 #92700a, 0 7px 14px rgba(0,0,0,0.4)',
            }}
          >
            {loading === 'double' ? '...' : 'DOUBLE'}
          </button>
        )}
      </div>

      {canDouble && (
        <p className="text-gray-600 text-[10px]">
          Double → {(currentBet * 2).toLocaleString('de-DE')} €
        </p>
      )}
    </motion.div>
  );
}
