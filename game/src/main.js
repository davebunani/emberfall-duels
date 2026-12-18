// Emberfall Duels renderer + input. The engine (engine.js) owns the rules;
// this file paints the arena table, animates events, and reads mouse/keyboard.
// ?shot=table|title|victory|defeat&seed=1 stages deterministic screenshots.

import { ELEMENTS } from './cards.js';
import { newDuel, startTurn, playCard, attackPhase, wardenTurn, canPlay, chainBonus, shotTableau } from './engine.js';
import { sfx, toggleMute } from './audio.js';

const app = document.getElementById('app');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '', 10) || 1;

let g = newDuel(shot ? seed : Math.floor(Math.random() * 1e9));
let showHelp = false;
let floats = []; // {side, lane|'hero', text, cls}
let anim = {};   // "you-1" -> css class, cleared after render

if (shot === 'table') shotTableau(g);
if (shot === 'victory') { shotTableau(g); g.phase = 'over'; g.winner = 'you'; g.foe.life = 0; g.you.life = 9; }
if (shot === 'defeat') { shotTableau(g); g.phase = 'over'; g.winner = 'foe'; g.you.life = 0; g.foe.life = 6; }
if (shot === 'title') g.phase = 'title';

// Decorative rising embers (pure CSS animation, seeded positions).
const embers = Array.from({ length: 26 }, (_, i) => {
  const x = (i * 173) % 100, s = 3 + (i * 7) % 6, d = 7 + (i * 13) % 9, delay = -(i * 1.7) % 12;
  return `<i style="left:${x}%;width:${s}px;height:${s}px;animation-duration:${d}s;animation-delay:${delay}s"></i>`;
}).join('');

// Original SVG card art per element: layered shapes, no images.
function art(el) {
  const c = ELEMENTS[el].color;
  const shapes = {
    ember: `<path d="M100 4 C112 44 152 70 152 122 a52 52 0 1 1 -104 0 C48 84 76 62 84 30 C90 52 98 60 106 64 C100 42 98 22 100 4Z" fill="${c}" opacity=".92"/>
            <path d="M100 62 C110 88 130 100 130 128 a30 30 0 1 1 -60 0 C70 104 90 88 100 62Z" fill="#ffd98a" opacity=".95"/>
            <path d="M100 104 C106 118 116 124 116 138 a16 16 0 1 1 -32 0 C84 124 94 116 100 104Z" fill="#fff3c4"/>
            <circle cx="42" cy="46" r="5" fill="#ffe9b0"/><circle cx="160" cy="34" r="4" fill="#ffe9b0"/><circle cx="146" cy="76" r="3" fill="#fff"/><circle cx="34" cy="96" r="3" fill="#ffd98a"/>`,
    tide: `<path d="M0 128 Q50 88 100 124 T200 118 L200 200 L0 200 Z" fill="${c}" opacity=".8"/>
           <path d="M0 152 Q50 118 100 148 T200 144 L200 200 L0 200 Z" fill="#bdeaff" opacity=".75"/>
           <path d="M100 14 C122 52 138 74 138 98 a38 38 0 1 1 -76 0 C62 74 78 52 100 14Z" fill="${c}" opacity=".92"/>
           <ellipse cx="86" cy="92" rx="10" ry="16" fill="#e6f7ff" opacity=".85"/>`,
    thorn: `<path d="M100 186 C96 120 98 70 100 22" stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round"/>
            <path d="M100 96 C66 92 44 70 40 38 C74 42 96 62 100 96Z" fill="${c}" opacity=".9"/>
            <path d="M100 74 C134 70 156 48 160 16 C126 20 104 40 100 74Z" fill="#a7e8b0" opacity=".9"/>
            <path d="M100 140 C70 138 52 122 48 98 C76 100 94 116 100 140Z" fill="#2f7a3d" opacity=".95"/>
            <path d="M84 118 l-22 -8 l14 20Z M116 100 l22 -10 l-12 22Z" fill="#eaffea"/>`,
    storm: `<path d="M112 6 L52 112 L96 112 L74 194 L156 76 L108 76 Z" fill="${c}" opacity=".95"/>
            <path d="M112 6 L52 112 L96 112 L74 194 L156 76 L108 76 Z" fill="none" stroke="#f3e2ff" stroke-width="3"/>
            <ellipse cx="58" cy="34" rx="42" ry="17" fill="#3a2150" opacity=".9"/><ellipse cx="146" cy="26" rx="48" ry="19" fill="#3a2150" opacity=".9"/>`,
  };
  return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${shapes[el]}</svg>`;
}

function cardHtml(card, opts = {}) {
  const el = ELEMENTS[card.element];
  const power = card.power !== undefined ? card.power + (card.bonus || 0) : null;
  const stats = card.kind === 'creature'
    ? `<div class="stats"><span class="stat atk">⚔ ${power}</span><span class="stat hp">♥ ${card.hp}</span></div>` : '';
  const chain = opts.chain ? ' · <b style="color:#ffe9b0">CHAIN +1</b>' : '';
  return `<div class="art">${art(card.element)}</div><div class="shade"></div>
    <span class="cost" title="Energy cost">${card.cost}</span>
    <span class="suit" title="${el.name}">${el.icon}</span>
    <span class="kindtag">${el.glyph} ${el.name.toUpperCase()} ${card.kind === 'spell' ? 'SPELL' : ''}</span>
    ${opts.key ? `<span class="key">${opts.key}</span>` : ''}
    <div class="cname">${card.name}</div>
    <div class="ctext">${card.text}${chain}</div>${stats}`;
}

function slotHtml(side, lane) {
  const card = g[side].lanes[lane];
  const sel = g.selected >= 0 ? g.you.hand[g.selected] : null;
  let targetable = false;
  if (sel && g.phase === 'play') {
    if (sel.kind === 'creature' && side === 'you' && !card) targetable = true;
    if (sel.kind === 'spell' && sel.fx === 'blast' && side === 'foe') targetable = true;
    if (sel.kind === 'spell' && sel.fx === 'buff' && side === 'you' && card) targetable = true;
    if (sel.kind === 'spell' && (sel.fx === 'heal' || sel.fx === 'draw') && side === 'you') targetable = true;
  }
  const cls = anim[`${side}-${lane}`] || '';
  const inner = card
    ? `<div class="card ${cls}" style="--c:${ELEMENTS[card.element].color}" data-card="${side}-${lane}">${cardHtml(card)}</div>`
    : (targetable ? '▶ PLAY HERE ◀' : side === 'foe' ? '— empty lane —' : '— your lane —');
  const float = floats.filter((f) => f.side === side && f.lane === lane)
    .map((f) => `<span class="floatnum ${f.cls || ''}" style="left:42%;top:26%">${f.text}</span>`).join('');
  return `<div class="slot ${side} ${targetable ? 'targetable' : ''}" data-slot="${side}-${lane}">${inner}${float}</div>`;
}

function heroHtml(side) {
  const s = g[side];
  const isYou = side === 'you';
  const backs = !isYou ? `<div class="foehand" title="Warden's hand">${s.hand.map(() => '<span class="cardback">▲</span>').join('')}</div>` : '';
  const energy = isYou
    ? `<div class="energy" title="Energy">${Array.from({ length: 6 }, (_, i) => `<span class="pip ${i < s.energy ? 'on' : ''}"></span>`).join('')}<span style="margin-left:5px">${s.energy}/${s.maxEnergy} ⚡</span></div>` : '';
  const float = floats.filter((f) => f.side === side && f.lane === 'hero')
    .map((f) => `<span class="floatnum ${f.cls || ''}" style="right:110px;top:-6px">${f.text}</span>`).join('');
  return `<section class="hero ${isYou ? 'you' : 'foe'}">
    <div class="portrait">${isYou ? '🛡️' : '👑'}</div>
    <div><h2>${isYou ? 'You — Emberfall Champion' : 'The Ashen Warden'}</h2>
    <div class="sub">${isYou ? 'Chain matching elements · counter the intent' : 'Its next move is foretold below — counter it!'}</div></div>
    ${backs}${energy}
    <div class="deckbox">DECK<b>${s.deck.length}</b></div>
    <div class="life">LIFE <span class="orb">${Math.max(0, s.life)}</span></div>${float}
  </section>`;
}

function handHtml() {
  return g.you.hand.map((card, i) => {
    const afford = canPlay(g, card);
    const chain = card.kind === 'creature' && chainBonus(g, card) > 0;
    return `<button class="card ${card.kind} ${i === g.selected ? 'selected' : ''} ${afford ? '' : 'unaffordable'}"
      style="--c:${ELEMENTS[card.element].color}" data-hand="${i}" aria-label="${card.name}, cost ${card.cost}">
      ${cardHtml(card, { key: i + 1, chain })}</button>`;
  }).join('') || '<div class="log">Your hand is empty — end the turn to draw.</div>';
}

function overlayHtml() {
  if (g.phase === 'title' || showHelp) {
    const suits = Object.values(ELEMENTS).map((e) =>
      `<div class="suitbadge" style="--c:${e.color};color:${e.color}"><div class="glyph">${e.icon}</div>${e.glyph} ${e.name.toUpperCase()}<small>${e.motto}</small></div>`).join('');
    const rules = showHelp ? `<ul class="rules">
      <li><b>Goal:</b> reduce the Ashen Warden from 20 life to 0 across 3 lanes.</li>
      <li><b>Each turn</b> your energy grows (max 6) and refills; you draw a card. Click a card (or press <kbd>1</kbd>–<kbd>7</kbd>), then click a glowing lane. <kbd>Space</kbd> ends the turn.</li>
      <li><b>Combat:</b> when you end your turn, your creatures strike the lane opposite — creature vs creature, or straight at the hero through an open lane. Then the Warden plays and strikes back.</li>
      <li><b>Chain combo:</b> summoning an element already on your side grants <b>+1 Power</b>.</li>
      <li><b>Elemental advantage:</b> 🔥 Ember &gt; 🌿 Thorn &gt; ⚡ Storm &gt; 💧 Tide &gt; 🔥 Ember — the winning element deals <b>+2 clash damage</b>.</li>
      <li><b>Intent:</b> the Warden's next summon is foretold every turn. Block its lane, burn it with a spell, or race it.</li></ul>` : '';
    return `<div class="overlay"><div class="panel">
      <h1>EMBERFALL<br>DUELS</h1>
      <p class="tagline">A three-lane elemental card battler against the Ashen Warden.<br>Chain your elements. Counter the foretold move. Burn the crown.</p>
      <div class="suits">${suits}</div>${rules}
      <button class="bigbtn" data-act="play">${showHelp && g.phase !== 'title' ? 'BACK TO DUEL' : '⚔ PLAY'}</button>
      ${showHelp ? '' : '<button class="bigbtn ghost" data-act="help">HOW TO PLAY</button>'}
    </div></div>`;
  }
  if (g.phase === 'over') {
    const won = g.winner === 'you';
    const confetti = won ? `<div class="confetti">${Array.from({ length: 42 }, (_, i) => {
      const colors = ['#ff7a33', '#f2b64f', '#38b6e8', '#58c96b', '#b678f0'];
      return `<i style="left:${(i * 97) % 100}%;background:${colors[i % 5]};animation-duration:${2.2 + (i % 7) * 0.35}s;animation-delay:${-(i % 11) * 0.22}s"></i>`;
    }).join('')}</div>` : '';
    return `<div class="overlay"><div class="panel">${confetti}
      <div style="font-size:64px">${won ? '🏆' : '💀'}</div>
      <h1 class="${won ? '' : 'defeat'}">${won ? 'VICTORY!' : 'DEFEAT'}</h1>
      <p class="tagline">${won
        ? 'The Ashen Warden crumbles into cinders. The ember crown is yours, Champion!'
        : 'The Warden keeps its crown of ash… this time. Shuffle up and duel again!'}</p>
      <div class="stats">
        <div class="statbox"><b>${g.turn}</b><span>TURNS</span></div>
        <div class="statbox"><b>${g.stats.slain}</b><span>CREATURES SLAIN</span></div>
        <div class="statbox"><b>${g.stats.damage}</b><span>HERO DAMAGE</span></div>
        <div class="statbox"><b>${g.stats.chains}</b><span>CHAIN COMBOS</span></div>
        <div class="statbox"><b>${Math.max(0, g.you.life)} ♥</b><span>LIFE LEFT</span></div>
      </div>
      <button class="bigbtn" data-act="rematch">↻ REMATCH</button>
    </div></div>`;
  }
  return '';
}

function render() {
  const lanes = [0, 1, 2].map((l) => `<div class="lane">
    <div class="lanename">${['◀ LEFT LANE', '◆ MIDDLE LANE', 'RIGHT LANE ▶'][l]}</div>
    ${slotHtml('foe', l)}<div class="vs">VS</div>${slotHtml('you', l)}</div>`).join('');
  app.innerHTML = `<div class="embers">${embers}</div>
    <header class="topbar">
      <div class="logo">🔥 EMBERFALL <small>DUELS</small></div>
      <div class="turnpill">TURN <b>${g.turn}</b> · ${g.phase === 'play' ? 'YOUR MOVE' : g.phase === 'over' ? 'DUEL OVER' : 'WARDEN MOVES…'}</div>
      <div><button class="iconbtn" data-act="help">? How to play</button>
      <button class="iconbtn" data-act="mute">🔊 Sound</button>
      <button class="iconbtn" data-act="rematch">↻ New duel</button></div>
    </header>
    ${heroHtml('foe')}
    <div class="intent"><span class="eye">👁 INTENT</span><span>${g.intent ? g.intent.text : 'The Warden is plotting…'}</span></div>
    <main class="board">${lanes}</main>
    ${heroHtml('you')}
    <section class="handrow">
      <div class="hand">${handHtml()}</div>
      <aside class="side">
        <button class="endturn" data-act="end" ${g.phase === 'play' ? '' : 'disabled'}>END TURN ▶<br><small style="font-size:12px">your creatures strike!</small></button>
        <div class="log">${g.log}</div>
        <div class="hint"><kbd>1</kbd>–<kbd>7</kbd> pick card · <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd> lane · <kbd>Space</kbd> end turn</div>
      </aside>
    </section>
    ${overlayHtml()}`;
  status.textContent = g.log.replace(/<[^>]+>/g, '');
  if (shot) window.__shotReady = true;
}

// Animate engine events one beat at a time, re-rendering between them.
async function playEvents(events) {
  for (const e of events) {
    anim = {}; floats = [];
    if (e.type === 'lunge') { anim[`${e.side}-${e.lane}`] = e.side === 'you' ? 'lunge-up' : 'lunge-down'; }
    if (e.type === 'hit') { anim[`${e.side}-${e.lane}`] = 'hurt'; floats.push({ side: e.side, lane: e.lane, text: `-${e.amount}${e.adv ? ' ADV!' : ''}` }); sfx.hit(); }
    if (e.type === 'hero') { floats.push({ side: e.side, lane: 'hero', text: `-${e.amount} ♥` }); sfx.hero(); }
    if (e.type === 'heal') { floats.push({ side: e.side, lane: 'hero', text: `+${e.amount} ♥`, cls: 'heal' }); sfx.heal(); }
    if (e.type === 'buff') { floats.push({ side: e.side, lane: e.lane, text: `+${e.amount}/+${e.amount}`, cls: 'heal' }); sfx.chain(); }
    if (e.type === 'summon') sfx.summon();
    if (e.type === 'chain') { floats.push({ side: 'you', lane: e.lane, text: 'CHAIN +1!', cls: 'heal' }); sfx.chain(); }
    render();
    await new Promise((r) => setTimeout(r, e.type === 'lunge' ? 420 : 380));
  }
  anim = {}; floats = []; render();
}

async function endTurn() {
  if (g.phase !== 'play') return;
  g.phase = 'busy'; g.selected = -1;
  g.log = 'Your creatures strike across the lanes!';
  render(); sfx.turn();
  const events = [];
  attackPhase(g, 'you', events);
  await playEvents(events);
  if (g.phase === 'over') { sfx.win(); render(); return; }
  const foeEvents = [];
  wardenTurn(g, foeEvents);
  await playEvents(foeEvents);
  if (g.phase === 'over') { sfx.lose(); render(); return; }
  g.turn++;
  startTurn(g);
  g.log = `Turn ${g.turn}. Energy refilled — counter the Warden's intent!`;
  render();
}

function pickCard(i) {
  if (g.phase !== 'play') return;
  const card = g.you.hand[i];
  if (!card) return;
  if (!canPlay(g, card)) { g.log = card.cost > g.you.energy ? `Not enough energy for <b>${card.name}</b> (cost ${card.cost}).` : `<b>${card.name}</b> needs a free lane / target.`; render(); return; }
  g.selected = g.selected === i ? -1 : i;
  sfx.select();
  if (g.selected >= 0) g.log = `<b>${card.name}</b> selected — click a glowing lane to ${card.kind === 'creature' ? 'summon' : 'cast'} it.`;
  render();
}

async function clickSlot(side, lane) {
  if (g.selected < 0 || g.phase !== 'play') return;
  const card = g.you.hand[g.selected];
  const events = playCard(g, g.selected, lane);
  if (!events) { g.log = `That lane won't work for <b>${card.name}</b> — pick a glowing lane.`; render(); return; }
  if (card.kind === 'spell') sfx.spell();
  await playEvents(events);
  if (g.phase === 'over') { sfx.win(); render(); }
}

app.addEventListener('click', (ev) => {
  const act = ev.target.closest('[data-act]')?.dataset.act;
  if (act === 'play') { showHelp = false; if (g.phase === 'title') { g = newDuel(Math.floor(Math.random() * 1e9)); startTurn(g); g.log = 'Turn 1. Summon a creature, then END TURN to strike!'; } render(); return; }
  if (act === 'help') { showHelp = true; render(); return; }
  if (act === 'mute') { ev.target.textContent = toggleMute() ? '🔇 Muted' : '🔊 Sound'; return; }
  if (act === 'rematch') { showHelp = false; g = newDuel(Math.floor(Math.random() * 1e9)); startTurn(g); g.log = 'A fresh duel! Summon, chain elements, counter the intent.'; render(); return; }
  if (act === 'end') { endTurn(); return; }
  const hand = ev.target.closest('[data-hand]');
  if (hand) { pickCard(Number(hand.dataset.hand)); return; }
  const slot = ev.target.closest('[data-slot]');
  if (slot) { const [side, lane] = slot.dataset.slot.split('-'); clickSlot(side, Number(lane)); }
});

let laneCursor = 1;
document.addEventListener('keydown', (ev) => {
  if (g.phase === 'title' && (ev.key === 'Enter' || ev.key === ' ')) { app.querySelector('[data-act="play"]')?.click(); return; }
  if (ev.key >= '1' && ev.key <= '7') pickCard(Number(ev.key) - 1);
  else if (ev.key === 'ArrowLeft') laneCursor = Math.max(0, laneCursor - 1);
  else if (ev.key === 'ArrowRight') laneCursor = Math.min(2, laneCursor + 1);
  else if (ev.key === 'Enter' && g.selected >= 0) {
    const card = g.you.hand[g.selected];
    clickSlot(card.kind === 'spell' && card.fx === 'blast' ? 'foe' : 'you', laneCursor);
  } else if (ev.key === ' ') { ev.preventDefault(); endTurn(); }
  else if (ev.key === 'Escape') { g.selected = -1; showHelp = false; render(); }
});

render();
