import { db } from './config';
import { ref, get, set, update, runTransaction, onValue, onDisconnect } from 'firebase/database';
import { createDeck, calculateHandValue, isBlackjack, isBust, dealerShouldHit } from '@/lib/blackjack';
import {
  PlayerName,
  Card,
  GameState,
  PlayerRoundData,
  PlayerRoundStatus,
  PLAYER_NAMES,
} from '@/types/game';

const INITIAL_MONEY = 10000;
const RESULTS_DISPLAY_MS = 3000;

// ─── Player management ───────────────────────────────────────────────

export async function initializePlayers() {
  for (const name of PLAYER_NAMES) {
    const snap = await get(ref(db, `players/${name}`));
    if (!snap.exists()) {
      await set(ref(db, `players/${name}`), {
        money: INITIAL_MONEY,
        online: false,
        lastSeen: Date.now(),
      });
    }
  }
}

export async function setPlayerOnline(name: PlayerName, online: boolean) {
  await update(ref(db, `players/${name}`), { online, lastSeen: Date.now() });
}

// Uses Firebase's .info/connected to register onDisconnect server-side.
// When the browser closes / network drops, Firebase immediately sets online: false
// on the server — no waiting for the heartbeat timeout.
export function startPresenceHeartbeat(name: PlayerName): () => void {
  const playerRef = ref(db, `players/${name}`);
  const connectedRef = ref(db, '.info/connected');

  const unsub = onValue(connectedRef, snap => {
    if (!snap.val()) return; // offline — can't write
    // Re-register each time we (re)connect so it survives network blips
    onDisconnect(playerRef).update({ online: false, lastSeen: Date.now() });
    update(playerRef, { online: true, lastSeen: Date.now() });
  });

  const interval = setInterval(() => {
    update(playerRef, { lastSeen: Date.now() });
  }, 5000);

  return () => { unsub(); clearInterval(interval); };
}

// ─── Game start ──────────────────────────────────────────────────────

export async function startBettingPhase() {
  const statusSnap = await get(ref(db, 'game/status'));
  const currentStatus = statusSnap.val();
  if (currentStatus === 'betting' || currentStatus === 'playing' || currentStatus === 'dealer') return;

  // Read online players directly from Firebase (most up-to-date)
  const OFFLINE_THRESHOLD = 12000;
  const playersSnap = await get(ref(db, 'players'));
  const playersData = playersSnap.val() || {};
  const onlinePlayers: PlayerName[] = PLAYER_NAMES.filter(name => {
    const p = playersData[name];
    return p?.online && Date.now() - (p?.lastSeen ?? 0) < OFFLINE_THRESHOLD;
  });

  if (onlinePlayers.length === 0) return;

  const startingMoney: Partial<Record<PlayerName, number>> = {};
  for (const name of onlinePlayers) {
    startingMoney[name] = playersData[name]?.money ?? INITIAL_MONEY;
  }

  const players: Partial<Record<PlayerName, PlayerRoundData>> = {};
  for (const name of onlinePlayers) {
    players[name] = { cards: [], bet: 0, betPlaced: false, status: 'betting' };
  }

  const roundSnap = await get(ref(db, 'game/round'));
  const round = (roundSnap.val() || 0) + 1;

  await set(ref(db, 'game'), {
    status: 'betting',
    round,
    deck: [],
    dealerCards: [],
    players,
    startingMoney,
    moneyApplied: false,
  });
}

// ─── Betting ─────────────────────────────────────────────────────────

export async function placeBet(playerName: PlayerName, bet: number) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'betting') return game;
    const player = game.players[playerName];
    if (!player) return game;

    const updatedGame: GameState = {
      ...game,
      players: {
        ...game.players,
        [playerName]: { ...player, bet, betPlaced: true },
      },
    };

    const allBet = Object.values(updatedGame.players).every(p => p?.betPlaced);
    if (allBet) {
      return dealCards(updatedGame);
    }
    return updatedGame;
  });
}


function dealCards(game: GameState): GameState {
  const deck = createDeck();
  const playerNames = Object.keys(game.players) as PlayerName[];
  let idx = 0;

  const players = { ...game.players };
  for (const name of playerNames) {
    const p = players[name];
    if (!p) continue;
    const cards: Card[] = [deck[idx++], deck[idx++]];
    const status: PlayerRoundStatus = isBlackjack(cards) ? 'blackjack' : 'playing';
    players[name] = { ...p, cards, status };
  }

  const dealerCards: Card[] = [deck[idx++], { ...deck[idx++], faceDown: true }];
  const remainingDeck = deck.slice(idx);

  const newGame: GameState = {
    ...game,
    status: 'playing',
    deck: remainingDeck,
    dealerCards,
    players,
  };

  return checkAllDone(newGame);
}

// ─── Player actions ──────────────────────────────────────────────────

export async function playerHit(playerName: PlayerName) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;
    const player = game.players[playerName];
    if (!player || player.status !== 'playing') return game;
    if (game.deck.length === 0) return game;

    const deck = [...game.deck];
    const card = deck.shift()!;
    const cards = [...player.cards, card];
    const bust = isBust(cards);
    const status: PlayerRoundStatus = bust ? 'bust' : 'playing';

    const updatedGame: GameState = {
      ...game,
      deck,
      players: {
        ...game.players,
        [playerName]: { ...player, cards, status },
      },
    };

    return checkAllDone(updatedGame);
  });
}

export async function playerStand(playerName: PlayerName) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;
    const player = game.players[playerName];
    if (!player || player.status !== 'playing') return game;

    const updatedGame: GameState = {
      ...game,
      players: {
        ...game.players,
        [playerName]: { ...player, status: 'standing' },
      },
    };

    return checkAllDone(updatedGame);
  });
}

export async function playerDouble(playerName: PlayerName, currentMoney: number) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;
    const player = game.players[playerName];
    if (!player || player.status !== 'playing') return game;
    if (player.cards.length !== 2) return game;

    const newBet = player.bet * 2;
    if (newBet > currentMoney) return game;
    if (game.deck.length === 0) return game;

    const deck = [...game.deck];
    const card = deck.shift()!;
    const cards = [...player.cards, card];
    const bust = isBust(cards);
    const status: PlayerRoundStatus = bust ? 'bust' : 'doubled';

    const updatedGame: GameState = {
      ...game,
      deck,
      players: {
        ...game.players,
        [playerName]: { ...player, cards, bet: newBet, status },
      },
    };

    return checkAllDone(updatedGame);
  });
}

function checkAllDone(game: GameState): GameState {
  const doneStatuses: PlayerRoundStatus[] = ['standing', 'bust', 'blackjack', 'doubled'];
  const allDone = Object.values(game.players).every(
    p => !p || doneStatuses.includes(p.status)
  );

  if (allDone && game.status === 'playing') {
    return runDealer(game);
  }
  return game;
}

// ─── Dealer phase ────────────────────────────────────────────────────

function runDealer(game: GameState): GameState {
  const deck = [...game.deck];
  const dealerCards: Card[] = game.dealerCards.map(c => ({ ...c, faceDown: false as boolean }));

  while (dealerShouldHit(dealerCards) && deck.length > 0) {
    dealerCards.push(deck.shift()!);
  }

  const dealerValue = calculateHandValue(dealerCards);
  const dealerBust = dealerValue > 21;

  const players = { ...game.players };
  const finalMoney: Partial<Record<PlayerName, number>> = {};

  for (const name of Object.keys(players) as PlayerName[]) {
    const player = players[name];
    if (!player) continue;

    const startMoney = game.startingMoney?.[name] ?? INITIAL_MONEY;
    let status: PlayerRoundStatus;
    let payout = 0;

    if (player.status === 'bust') {
      status = 'lost';
      payout = -player.bet;
    } else if (player.status === 'blackjack') {
      status = 'won';
      payout = Math.floor(player.bet * 1.5);
    } else {
      const playerValue = calculateHandValue(player.cards);
      if (dealerBust || playerValue > dealerValue) {
        status = 'won';
        payout = player.bet;
      } else if (playerValue === dealerValue) {
        status = 'push';
        payout = 0;
      } else {
        status = 'lost';
        payout = -player.bet;
      }
    }

    players[name] = { ...player, status, payout };
    finalMoney[name] = Math.max(0, startMoney + payout);
  }

  return {
    ...game,
    status: 'results',
    deck,
    dealerCards,
    players,
    finalMoney,
    moneyApplied: false,
    autoStartAt: Date.now() + RESULTS_DISPLAY_MS,
  };
}

// ─── Apply results (only one client executes this) ───────────────────

export async function applyMoneyIfNeeded(game: GameState) {
  if (!game.finalMoney || game.moneyApplied) return;

  let shouldApply = false;
  await runTransaction(ref(db, 'game/moneyApplied'), (val: boolean | null) => {
    if (val === true) return val; // Already applied
    shouldApply = true;
    return true;
  });

  if (!shouldApply) return;

  const updates: Record<string, number> = {};
  for (const [name, money] of Object.entries(game.finalMoney)) {
    updates[`players/${name}/money`] = money as number;
  }

  if (Object.keys(updates).length > 0) {
    await update(ref(db), updates);
  }
}

// ─── Remove offline players who haven't bet ──────────────────────────

export async function removeOfflineBettors(offlinePlayers: PlayerName[]) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'betting') return game;

    const players = { ...game.players };
    let changed = false;

    for (const name of offlinePlayers) {
      const p = players[name];
      if (p && !p.betPlaced) {
        delete players[name];
        changed = true;
      }
    }

    if (!changed) return game;
    if (Object.keys(players).length === 0) return { ...game, status: 'waiting', players };

    const allBet = Object.values(players).every(p => p?.betPlaced);
    if (allBet) return dealCards({ ...game, players });

    return { ...game, players };
  });
}

// ─── Auto-restart ────────────────────────────────────────────────────

export async function triggerAutoRestart() {
  let transitioned = false;
  await runTransaction(ref(db, 'game/status'), (status: string | null) => {
    if (status !== 'results') return status;
    transitioned = true;
    return 'restarting';
  });

  if (!transitioned) return;

  await startBettingPhase();
}

// ─── Session-Reset wenn alle offline ─────────────────────────────────

export async function resetIfAllOffline() {
  const OFFLINE_THRESHOLD = 12000;

  // Nochmal aus Firebase prüfen ob wirklich alle offline sind
  const playersSnap = await get(ref(db, 'players'));
  const playersData = playersSnap.val() || {};
  const anyOnline = PLAYER_NAMES.some(name => {
    const p = playersData[name];
    return p?.online && Date.now() - (p?.lastSeen ?? 0) < OFFLINE_THRESHOLD;
  });
  if (anyOnline) return;

  const gameSnap = await get(ref(db, 'game'));
  const game = gameSnap.val() as GameState | null;
  if (!game || game.status === 'waiting') return;

  // Verluste anwenden für Spieler die schon gesetzt hatten
  const moneyUpdates: Record<string, number> = {};
  if (game.players && !game.moneyApplied) {
    for (const name of PLAYER_NAMES) {
      const p = game.players[name as PlayerName];
      if (p?.betPlaced && p.bet > 0) {
        const startMoney = game.startingMoney?.[name as PlayerName] ?? INITIAL_MONEY;
        moneyUpdates[`players/${name}/money`] = Math.max(0, startMoney - p.bet);
      }
    }
  }

  const updates: Record<string, unknown> = { ...moneyUpdates };
  if (Object.keys(moneyUpdates).length > 0) {
    await update(ref(db), updates);
  }

  // Tisch komplett resetten
  await set(ref(db, 'game'), {
    status: 'waiting',
    round: 0,
    deck: [],
    dealerCards: [],
    players: {},
    moneyApplied: false,
  });
}

// ─── Admin ───────────────────────────────────────────────────────────

export async function resetGame() {
  await set(ref(db, 'game'), {
    status: 'waiting',
    round: 0,
    deck: [],
    dealerCards: [],
    players: {},
    moneyApplied: false,
  });
}

export async function adminSetMoney(playerName: PlayerName, amount: number, mode: 'add' | 'set') {
  if (mode === 'set') {
    await set(ref(db, `players/${playerName}/money`), Math.max(0, amount));
  } else {
    await runTransaction(ref(db, `players/${playerName}/money`), (current: number | null) => {
      return Math.max(0, (current ?? INITIAL_MONEY) + amount);
    });
  }
}

// ─── Auto-stand offline players ──────────────────────────────────────

export async function autoStandOfflinePlayers(onlinePlayers: PlayerName[]) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;

    let changed = false;
    const players = { ...game.players };

    for (const name of Object.keys(players) as PlayerName[]) {
      const p = players[name];
      if (!p || p.status !== 'playing') continue;
      if (!onlinePlayers.includes(name)) {
        players[name] = { ...p, status: 'standing' };
        changed = true;
      }
    }

    if (!changed) return game;
    return checkAllDone({ ...game, players });
  });
}
