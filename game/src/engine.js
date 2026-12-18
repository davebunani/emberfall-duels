// Emberfall Duels rules engine: turns, energy, lanes, chain combos,
// elemental clash advantage, spells, and the Ashen Warden's telegraphed AI.
// Pure state transitions — rendering and animation live in main.js.

import { ELEMENTS, buildDeck, cardById } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let uid = 0;
const inst = (id) => ({ uid: ++uid, ...cardById(id), hp: cardById(id).health ?? 0, bonus: 0 });

export function newDuel(seed = 1) {
  const rng = makeRng(seed);
  const side = () => ({ life: 20, deck: buildDeck(rng), hand: [], lanes: [null, null, null], energy: 0, maxEnergy: 0 });
  const g = {
    rng, turn: 1, phase: 'title', // title | play | busy | over
    you: side(), foe: side(), selected: -1, intent: null,
    log: 'The Ashen Warden shuffles a deck of cinders…',
    stats: { played: 0, slain: 0, damage: 0, chains: 0 },
    winner: null,
  };
  for (let i = 0; i < 4; i++) { draw(g.you); draw(g.foe); }
  return g;
}

export function draw(side, n = 1) {
  for (let i = 0; i < n; i++) {
    if (side.deck.length && side.hand.length < 7) side.hand.push(inst(side.deck.pop()));
  }
}

export function startTurn(g) {
  g.you.maxEnergy = Math.min(6, g.you.maxEnergy + 1);
  g.you.energy = g.you.maxEnergy;
  if (g.turn > 1) draw(g.you);
  g.phase = 'play';
  g.selected = -1;
  planIntent(g);
}

// The Warden announces its move before your turn, so you can counter it:
// block the lane, save removal, or race it. It then does what it said.
export function planIntent(g) {
  const foe = g.foe;
  const energy = Math.min(6, g.turn + 1);
  const playable = foe.hand.filter((c) => c.cost <= energy);
  const empty = [0, 1, 2].filter((l) => !foe.lanes[l]);
  const creatures = playable.filter((c) => c.kind === 'creature');
  if (creatures.length && empty.length) {
    creatures.sort((a, b) => (b.power + b.health) - (a.power + a.health));
    const card = creatures[0];
    // Prefer a lane where it wins the elemental clash or hits an open lane.
    let lane = empty[0], best = -1;
    for (const l of empty) {
      const opp = g.you.lanes[l];
      let score = opp ? 1 : 3;
      if (opp && ELEMENTS[card.element].beats === opp.element) score += 3;
      if (opp && ELEMENTS[opp.element].beats === card.element) score -= 2;
      if (score > best) { best = score; lane = l; }
    }
    g.intent = { type: 'creature', cardUid: card.uid, lane,
      text: `The Warden will summon <b>${card.name}</b> (${card.power}/${card.health} ${ELEMENTS[card.element].name}) in the <b>${['left', 'middle', 'right'][lane]} lane</b>` };
    return;
  }
  const spells = playable.filter((c) => c.kind === 'spell');
  if (spells.length) {
    const card = spells[0];
    g.intent = { type: 'spell', cardUid: card.uid, lane: 1,
      text: `The Warden is gathering power for <b>${card.name}</b> — ${card.text}` };
    return;
  }
  g.intent = { type: 'wait', text: 'The Warden watches, saving its strength…' };
}

export function chainBonus(g, card) {
  // Playing an element already on your side of the table chains: +1 Power.
  return g.you.lanes.some((c) => c && c.element === card.element) ? 1 : 0;
}

export function canPlay(g, card) {
  if (g.phase !== 'play' || card.cost > g.you.energy) return false;
  if (card.kind === 'creature') return g.you.lanes.some((c) => !c);
  if (card.fx === 'buff') return g.you.lanes.some((c) => c);
  return true;
}

// Returns a list of events for the renderer to animate, or null if illegal.
export function playCard(g, handIndex, lane) {
  const card = g.you.hand[handIndex];
  if (!card || !canPlay(g, card)) return null;
  if (card.kind === 'creature' && g.you.lanes[lane]) return null;
  if (card.fx === 'buff' && !g.you.lanes[lane]) return null;
  g.you.hand.splice(handIndex, 1);
  g.you.energy -= card.cost;
  g.selected = -1;
  g.stats.played++;
  const events = [];
  if (card.kind === 'creature') {
    const chain = chainBonus(g, card);
    card.bonus += chain;
    if (chain) { g.stats.chains++; events.push({ type: 'chain', lane, text: `CHAIN +1 — ${ELEMENTS[card.element].name} resonates!` }); }
    g.you.lanes[lane] = card;
    g.log = `You summon <b>${card.name}</b> (${card.power + card.bonus}/${card.hp}) to the ${['left', 'middle', 'right'][lane]} lane.${chain ? ' <b>Chain +1 Power!</b>' : ''}`;
    events.push({ type: 'summon', side: 'you', lane });
  } else {
    applySpell(g, 'you', card, lane, events);
  }
  checkEnd(g);
  return events;
}

function applySpell(g, who, card, lane, events) {
  const me = g[who], them = who === 'you' ? g.foe : g.you;
  const name = who === 'you' ? 'You cast' : 'The Warden casts';
  if (card.fx === 'blast') {
    const target = them.lanes[lane];
    if (target) {
      target.hp -= card.amount;
      g.log = `${name} <b>${card.name}</b> — ${card.amount} damage to ${target.name}.`;
      events.push({ type: 'hit', side: who === 'you' ? 'foe' : 'you', lane, amount: card.amount });
      if (target.hp <= 0) { them.lanes[lane] = null; if (who === 'you') g.stats.slain++; events.push({ type: 'die', side: who === 'you' ? 'foe' : 'you', lane }); }
    } else {
      them.life -= card.amount;
      if (who === 'you') g.stats.damage += card.amount;
      g.log = `${name} <b>${card.name}</b> — ${card.amount} damage straight to the hero!`;
      events.push({ type: 'hero', side: who === 'you' ? 'foe' : 'you', amount: card.amount });
    }
  } else if (card.fx === 'heal') {
    me.life = Math.min(20, me.life + card.amount);
    g.log = `${name} <b>${card.name}</b> and restore ${card.amount} life.`;
    events.push({ type: 'heal', side: who, amount: card.amount });
  } else if (card.fx === 'draw') {
    draw(me, card.amount);
    g.log = `${name} <b>${card.name}</b> and draw ${card.amount} cards.`;
    events.push({ type: 'draw', side: who });
  } else if (card.fx === 'buff') {
    const target = me.lanes[lane];
    if (target) { target.bonus += card.amount; target.hp += card.amount; }
    g.log = `${name} <b>${card.name}</b> — ${target ? target.name : 'a creature'} surges +${card.amount}/+${card.amount}.`;
    events.push({ type: 'buff', side: who, lane, amount: card.amount });
  }
}

// One side's creatures strike the lane opposite: creature vs creature is a
// clash (both deal Power, +2 with elemental advantage); an open lane hits life.
export function attackPhase(g, who, events) {
  const me = g[who], them = who === 'you' ? g.foe : g.you;
  for (let lane = 0; lane < 3; lane++) {
    const atk = me.lanes[lane];
    if (!atk) continue;
    const def = them.lanes[lane];
    const adv = def && ELEMENTS[atk.element].beats === def.element ? 2 : 0;
    const dmg = atk.power + atk.bonus + adv;
    events.push({ type: 'lunge', side: who, lane });
    if (def) {
      def.hp -= dmg;
      atk.hp -= def.power + def.bonus + (ELEMENTS[def.element].beats === atk.element ? 2 : 0);
      events.push({ type: 'hit', side: who === 'you' ? 'foe' : 'you', lane, amount: dmg, adv: !!adv });
      if (def.hp <= 0) { them.lanes[lane] = null; if (who === 'you') g.stats.slain++; events.push({ type: 'die', side: who === 'you' ? 'foe' : 'you', lane }); }
      if (atk.hp <= 0) { me.lanes[lane] = null; events.push({ type: 'die', side: who, lane }); }
    } else {
      them.life -= dmg;
      if (who === 'you') g.stats.damage += dmg;
      events.push({ type: 'hero', side: who === 'you' ? 'foe' : 'you', amount: dmg });
    }
    if (checkEnd(g)) return;
  }
}

export function wardenTurn(g, events) {
  const foe = g.foe;
  foe.maxEnergy = Math.min(6, g.turn + 1);
  foe.energy = foe.maxEnergy;
  draw(foe);
  const intent = g.intent;
  let card = intent && foe.hand.find((c) => c.uid === intent.cardUid);
  if (card && card.cost <= foe.energy) {
    foe.hand.splice(foe.hand.indexOf(card), 1);
    foe.energy -= card.cost;
    if (card.kind === 'creature') {
      let lane = intent.lane;
      if (foe.lanes[lane]) lane = [0, 1, 2].find((l) => !foe.lanes[l]);
      if (lane !== undefined) {
        if (foe.lanes.some((c) => c && c.element === card.element)) card.bonus += 1;
        foe.lanes[lane] = card;
        g.log = `The Warden summons <b>${card.name}</b> (${card.power + card.bonus}/${card.hp}) — exactly as foretold.`;
        events.push({ type: 'summon', side: 'foe', lane });
      }
    } else {
      // Aim blasts at your strongest creature, else the middle lane.
      let lane = 1, best = -1;
      g.you.lanes.forEach((c, l) => { if (c && c.power + c.bonus > best) { best = c.power + c.bonus; lane = l; } });
      if (card.fx === 'buff') { const l = foe.lanes.findIndex((c) => c); if (l >= 0) lane = l; }
      applySpell(g, 'foe', card, lane, events);
    }
  } else {
    g.log = 'The Warden bides its time, embers low.';
  }
  if (checkEnd(g)) return;
  attackPhase(g, 'foe', events);
}

export function checkEnd(g) {
  if (g.foe.life <= 0) { g.winner = 'you'; g.phase = 'over'; return true; }
  if (g.you.life <= 0) { g.winner = 'foe'; g.phase = 'over'; return true; }
  return false;
}

// Deterministic mid-duel tableau for the cover screenshot (?shot=table):
// both boards populated, a chain play highlighted, intent on display.
export function shotTableau(g) {
  const put = (side, lane, id, hp, bonus = 0) => { const c = inst(id); if (hp) c.hp = hp; c.bonus = bonus; side.lanes[lane] = c; };
  g.phase = 'play'; g.turn = 5;
  g.you.life = 14; g.foe.life = 11;
  g.you.maxEnergy = 5; g.you.energy = 4; g.foe.maxEnergy = 5; g.foe.energy = 5;
  put(g.foe, 0, 'briarwolf', 2); put(g.foe, 1, 'grovewarden', 5); put(g.foe, 2, 'staticfox', 2);
  put(g.you, 0, 'cindermaw', 2, 1); put(g.you, 1, 'tidecaller', 3);
  g.you.hand = ['ashknight', 'emberbolt', 'galerider', 'bloom', 'pyredrake'].map(inst);
  g.foe.hand = ['venomvine', 'emberbolt', 'reefgolem', 'acornscout'].map(inst);
  g.you.deck = g.you.deck.slice(0, 13); g.foe.deck = g.foe.deck.slice(0, 12);
  g.selected = 0;
  g.intent = { type: 'creature', lane: 2, text: 'The Warden will summon <b>Venom Vine</b> (5/2 Thorn) in the <b>right lane</b> — block it or burn it!' };
  g.log = '<b>Chain ready:</b> Ashen Knight matches Cindermaw — Ember +1 Power. Click a glowing lane!';
  g.stats = { played: 6, slain: 3, damage: 9, chains: 2 };
  return g;
}
