'use client';
import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameState } from '@/hooks/useGameState';
import { usePlayersData } from '@/hooks/usePlayersData';
import { DealerSection } from './DealerSection';
import { PlayerSection } from './PlayerSection';
import { BettingPanel } from './BettingPanel';
import { ActionButtons } from './ActionButtons';
import { PlayerName, PLAYER_NAMES } from '@/types/game';
import {
  startBettingPhase,
  setPlayerOnline,
  startPresenceHeartbeat,
  applyMoneyIfNeeded,
  triggerAutoRestart,
  autoStandOfflinePlayers,
  removeOfflineBettors,
  resetIfAllOffline,
  initializePlayers,
} from '@/firebase/gameActions';
import { calculateHandValue } from '@/lib/blackjack';
import { sounds } from '@/lib/sounds';

interface GameTableProps { playerName: PlayerName; }

const OFFLINE_THRESHOLD = 6000; // backup; onDisconnect handles instant cleanup

export function GameTable({ playerName }: GameTableProps) {
  const { game, loading } = useGameState();
  const playersData = usePlayersData();
  const prevStatusRef   = useRef<string | null>(null);
  const resultsHandledRef = useRef(false);
  const autoRestartRef  = useRef(false);

  useEffect(() => {
    initializePlayers();
    setPlayerOnline(playerName, true);
    const stop = startPresenceHeartbeat(playerName);
    const handleUnload = () => setPlayerOnline(playerName, false);
    window.addEventListener('beforeunload', handleUnload);
    return () => { stop(); setPlayerOnline(playerName, false); window.removeEventListener('beforeunload', handleUnload); };
  }, [playerName]);

  const onlinePlayers: PlayerName[] = PLAYER_NAMES.filter(name => {
    const p = playersData?.[name];
    return p?.online && Date.now() - (p?.lastSeen ?? 0) < OFFLINE_THRESHOLD;
  });

  useEffect(() => {
    if (!game) return;
    const prev = prevStatusRef.current;
    prevStatusRef.current = game.status;
    if (prev === 'playing' && game.status === 'results') {
      const r = game.players?.[playerName];
      if (r) setTimeout(() => {
        if (r.status === 'won') sounds.win();
        else if (r.status === 'blackjack') sounds.blackjack();
        else if (r.status === 'lost') sounds.lose();
        else if (r.status === 'bust') sounds.bust();
      }, 400);
    }
  }, [game, playerName]);

  useEffect(() => {
    if (!game || game.status !== 'results') { resultsHandledRef.current = false; return; }
    if (resultsHandledRef.current) return;
    resultsHandledRef.current = true;
    applyMoneyIfNeeded(game);
  }, [game?.status]);

  useEffect(() => {
    if (!game || game.status !== 'results' || !game.autoStartAt) return;
    autoRestartRef.current = false;
    const delay = game.autoStartAt - Date.now();
    const t = setTimeout(async () => {
      if (autoRestartRef.current) return;
      autoRestartRef.current = true;
      await triggerAutoRestart();
    }, Math.max(0, delay));
    return () => clearTimeout(t);
  }, [game?.status, game?.autoStartAt]);

  // Wenn alle offline → nach 3s Tisch resetten
  useEffect(() => {
    if (onlinePlayers.length > 0) return;
    const timer = setTimeout(() => resetIfAllOffline(), 3000);
    return () => clearTimeout(timer);
  }, [onlinePlayers.length]);

  // Sofort wenn jemand offline geht: auto-stand während playing
  useEffect(() => {
    if (!game || game.status !== 'playing') return;
    autoStandOfflinePlayers(onlinePlayers);
  }, [onlinePlayers.join(',')]);

  // Sofort wenn jemand offline geht: rausschmeißen wenn noch kein Bet während betting
  useEffect(() => {
    if (!game || game.status !== 'betting') return;
    const offlineUnbet = PLAYER_NAMES.filter(name => {
      const r = game.players?.[name];
      return r && !r.betPlaced && !onlinePlayers.includes(name);
    });
    if (offlineUnbet.length > 0) removeOfflineBettors(offlineUnbet);
  }, [onlinePlayers.join(',')]);

  if (loading || !playersData) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#071c14' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-2 border-t-yellow-400 border-yellow-400/20 animate-spin" />
          <div className="text-sm tracking-widest uppercase" style={{ color: '#D4AF37' }}>Verbinde…</div>
        </div>
      </div>
    );
  }

  const myPlayerData  = playersData[playerName];
  const myMoney       = myPlayerData?.money ?? 0;
  const myRoundData   = game?.players?.[playerName];
  const gameStatus    = game?.status ?? 'waiting';
  const isInRound     = !!myRoundData;
  const myCards       = myRoundData?.cards ?? [];
  const myHandValue   = calculateHandValue(myCards);
  const isMyTurn      = gameStatus === 'playing' && myRoundData?.status === 'playing';
  const isDealer      = gameStatus === 'dealer';
  const canStart      = gameStatus === 'waiting' && onlinePlayers.length > 0;
  const myResult      = gameStatus === 'results' ? myRoundData?.status : null;
  const myPayout      = myRoundData?.payout;

  // Current player always in center; others only shown if online or in current round
  const visibleOthers = PLAYER_NAMES.filter(n =>
    n !== playerName && (onlinePlayers.includes(n) || !!game?.players?.[n])
  );
  const orderedPlayers: PlayerName[] = [
    ...visibleOthers.slice(0, 1),
    playerName,
    ...visibleOthers.slice(1),
  ];

  return (
    <div className="flex flex-col" style={{
      height: '100dvh',
      overflow: 'hidden',
      background: 'radial-gradient(ellipse at 50% 10%, #1a6040 0%, #0d3d28 40%, #061a11 80%, #030e09 100%)',
    }}>
      {/* ── Centered win overlay ── */}
      <AnimatePresence>
        {myResult && (myResult === 'won' || myResult === 'blackjack' || myResult === 'lost' || myResult === 'bust' || myResult === 'push') && (
          <motion.div
            key={myResult}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 400, damping: 18 }}
            className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
          >
            <div className="flex flex-col items-center gap-2 px-10 py-6 rounded-3xl text-center"
              style={{
                background: myResult === 'won' || myResult === 'blackjack'
                  ? 'rgba(0,0,0,0.82)'
                  : myResult === 'lost' || myResult === 'bust'
                  ? 'rgba(0,0,0,0.82)'
                  : 'rgba(0,0,0,0.75)',
                border: myResult === 'won' || myResult === 'blackjack'
                  ? '2px solid #D4AF37'
                  : myResult === 'lost' || myResult === 'bust'
                  ? '2px solid rgba(220,38,38,0.6)'
                  : '2px solid rgba(255,255,255,0.15)',
                boxShadow: myResult === 'won' || myResult === 'blackjack'
                  ? '0 0 60px rgba(212,175,55,0.4), 0 0 120px rgba(212,175,55,0.15)'
                  : '0 8px 40px rgba(0,0,0,0.6)',
              }}>
              {myResult === 'blackjack' && (
                <div className="animate-shimmer-gold font-black text-4xl tracking-wider">BLACKJACK!</div>
              )}
              {myResult === 'won' && (
                <div className="font-black text-4xl text-green-400 tracking-wide">GEWONNEN! 🏆</div>
              )}
              {(myResult === 'lost' || myResult === 'bust') && (
                <div className="font-black text-3xl text-red-500">{myResult === 'bust' ? 'BUST!' : 'VERLOREN'}</div>
              )}
              {myResult === 'push' && (
                <div className="font-black text-3xl text-gray-400">UNENTSCHIEDEN</div>
              )}
              {myPayout !== undefined && (
                <div className={`font-black text-3xl ${myPayout > 0 ? 'text-green-400' : myPayout < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                  {myPayout > 0 ? `+${myPayout.toLocaleString('de-DE')} €` :
                   myPayout < 0 ? `${myPayout.toLocaleString('de-DE')} €` : '±0 €'}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Felt texture overlay */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.035]" style={{
        backgroundImage: `repeating-linear-gradient(0deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1px, transparent 1px, transparent 4px),
          repeating-linear-gradient(90deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1px, transparent 1px, transparent 4px)`,
        backgroundSize: '4px 4px',
      }} />

      {/* ── Header ── */}
      <header className="flex items-center justify-between px-4 pt-3 pb-2 flex-shrink-0">
        <a href="/" className="text-gray-600 text-xs hover:text-gray-400 transition-colors font-medium">← Exit</a>

        <div className="flex items-center gap-2">
          <span className="text-gray-600 text-xs font-mono">R.{game?.round ?? '–'}</span>
          <span className="text-gray-700">·</span>
          <span className="text-xs font-black tracking-[0.2em] uppercase" style={{ color: '#D4AF37' }}>
            ♠ Blackjack ♦
          </span>
          <span className="text-gray-700">·</span>
          <span className="text-gray-500 text-xs">{playerName}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-green-500 text-xs font-medium">{onlinePlayers.length}</span>
        </div>
      </header>

      {/* ── Gold top border ── */}
      <div className="h-px mx-4 flex-shrink-0" style={{ background: 'linear-gradient(90deg, transparent, rgba(212,175,55,0.4), transparent)' }} />

      {/* ── Dealer zone ── */}
      <div className="flex-shrink-0 pt-3 pb-2 mx-3 rounded-xl"
        style={{ background: 'rgba(0,0,0,0.2)' }}>
        <DealerSection cards={game?.dealerCards ?? []} isPlaying={isDealer} />
      </div>

      {/* ── Gold divider ── */}
      <div className="flex items-center gap-3 mx-4 my-2 flex-shrink-0">
        <div className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(212,175,55,0.5))' }} />
        <span className="text-[9px] tracking-[0.25em] uppercase font-bold" style={{ color: 'rgba(212,175,55,0.5)' }}>Players</span>
        <div className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, rgba(212,175,55,0.5), transparent)' }} />
      </div>

      {/* ── Player seats ── */}
      <div className={`grid gap-2 px-2 flex-shrink-0 ${orderedPlayers.length === 1 ? 'grid-cols-1 max-w-[180px] mx-auto' : orderedPlayers.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {orderedPlayers.map(name => (
          <PlayerSection
            key={name}
            name={name}
            money={playersData[name]?.money ?? 0}
            roundData={game?.players?.[name]}
            isCurrentPlayer={name === playerName}
            isOnline={onlinePlayers.includes(name)}
            gameStatus={gameStatus}
          />
        ))}
      </div>

      {/* ── Action area ── */}
      <div className="flex-1 flex flex-col items-center justify-end px-4 pt-4"
        style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom, 2rem))' }}>
        <AnimatePresence mode="wait">

          {/* Waiting */}
          {gameStatus === 'waiting' && (
            <motion.div key="waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4">
              <p className="text-gray-500 text-sm text-center">
                {onlinePlayers.length === 0 ? 'Keine Spieler online' : `${onlinePlayers.join(', ')} am Tisch`}
              </p>
              {canStart && (
                <button onClick={() => startBettingPhase()}
                  className="px-10 py-4 rounded-2xl font-black text-black text-lg tracking-wide transition-all active:scale-95"
                  style={{
                    background: 'linear-gradient(135deg, #FFD700, #D4AF37)',
                    boxShadow: '0 6px 0 rgba(100,70,0,0.7), 0 10px 30px rgba(212,175,55,0.3)',
                  }}>
                  SPIEL STARTEN ♠
                </button>
              )}
            </motion.div>
          )}

          {/* Betting */}
          {gameStatus === 'betting' && isInRound && myRoundData && (
            <motion.div key="betting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full">
              <BettingPanel
                playerName={playerName}
                currentMoney={myMoney}
                currentBet={myRoundData.bet}
                betPlaced={myRoundData.betPlaced}
              />
            </motion.div>
          )}

          {/* Watching */}
          {gameStatus === 'betting' && !isInRound && (
            <motion.div key="watching" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="text-center text-gray-600 text-sm">
              Du nimmst an der nächsten Runde teil
            </motion.div>
          )}

          {/* My turn */}
          {isMyTurn && (
            <motion.div key="action" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <ActionButtons
                playerName={playerName}
                currentMoney={myMoney}
                currentBet={myRoundData?.bet ?? 0}
                cardCount={myCards.length}
                handValue={myHandValue}
              />
            </motion.div>
          )}

          {/* Done, waiting for others */}
          {gameStatus === 'playing' && isInRound && myRoundData?.status !== 'playing' && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="text-center text-gray-600 text-sm">
              Warte auf andere Spieler…
            </motion.div>
          )}

          {/* Watching during play */}
          {gameStatus === 'playing' && !isInRound && (
            <motion.div key="watchplay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="text-center text-gray-600 text-sm">
              Nächste Runde…
            </motion.div>
          )}

          {/* Dealer */}
          {isDealer && (
            <motion.div key="dealer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2">
              <span className="animate-pulse font-bold tracking-widest text-sm uppercase" style={{ color: '#D4AF37' }}>
                Dealer spielt…
              </span>
            </motion.div>
          )}

          {/* Results */}
          {gameStatus === 'results' && (
            <motion.div key="results" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              className="text-center text-gray-600 text-xs tracking-widest uppercase">
              Nächste Runde startet…
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
