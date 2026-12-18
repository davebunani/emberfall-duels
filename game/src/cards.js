// Emberfall Duels card pool: four elemental suits, each with its own colour AND
// glyph shape so suits stay readable at thumbnail size. Ember beats Thorn,
// Thorn beats Storm, Storm beats Tide, Tide beats Ember (+2 clash damage).

export const ELEMENTS = {
  ember: { name: 'Ember', glyph: '▲', icon: '🔥', color: '#ff7a33', beats: 'thorn', motto: 'burns the grove' },
  tide:  { name: 'Tide',  glyph: '●', icon: '💧', color: '#38b6e8', beats: 'ember', motto: 'drowns the flame' },
  thorn: { name: 'Thorn', glyph: '◆', icon: '🌿', color: '#58c96b', beats: 'storm', motto: 'grounds the lightning' },
  storm: { name: 'Storm', glyph: '✦', icon: '⚡', color: '#b678f0', beats: 'tide',  motto: 'splits the wave' },
};

// kind: creature (power/health, fights in a lane) or spell (one-shot effect).
// fx: damage | heal | draw | buff | blast (damage to a lane + its hero if empty)
export const CARDS = [
  { id: 'cindermaw', name: 'Cindermaw', element: 'ember', kind: 'creature', cost: 2, power: 3, health: 2, text: 'A jaw of living coals.' },
  { id: 'ashknight', name: 'Ashen Knight', element: 'ember', kind: 'creature', cost: 3, power: 3, health: 4, text: 'Sworn to the last ember.' },
  { id: 'pyredrake', name: 'Pyre Drake', element: 'ember', kind: 'creature', cost: 5, power: 6, health: 5, text: 'Its wings fan the pyre.' },
  { id: 'emberimp', name: 'Ember Imp', element: 'ember', kind: 'creature', cost: 1, power: 2, health: 1, text: 'Small spark, big opinions.' },
  { id: 'tidecaller', name: 'Tidecaller', element: 'tide', kind: 'creature', cost: 2, power: 2, health: 4, text: 'The shore answers her.' },
  { id: 'reefgolem', name: 'Reef Golem', element: 'tide', kind: 'creature', cost: 4, power: 3, health: 7, text: 'Patient as the deep.' },
  { id: 'mistserpent', name: 'Mist Serpent', element: 'tide', kind: 'creature', cost: 3, power: 4, health: 3, text: 'Seen once, feared twice.' },
  { id: 'puddlesprite', name: 'Puddle Sprite', element: 'tide', kind: 'creature', cost: 1, power: 1, health: 3, text: 'Mostly splash, partly brave.' },
  { id: 'briarwolf', name: 'Briar Wolf', element: 'thorn', kind: 'creature', cost: 2, power: 3, health: 3, text: 'Thorns where fur should be.' },
  { id: 'grovewarden', name: 'Grove Warden', element: 'thorn', kind: 'creature', cost: 4, power: 4, health: 6, text: 'The old trees walk with him.' },
  { id: 'venomvine', name: 'Venom Vine', element: 'thorn', kind: 'creature', cost: 3, power: 5, health: 2, text: 'One sting is a sermon.' },
  { id: 'acornscout', name: 'Acorn Scout', element: 'thorn', kind: 'creature', cost: 1, power: 2, health: 2, text: 'Reports back by autumn.' },
  { id: 'galerider', name: 'Gale Rider', element: 'storm', kind: 'creature', cost: 3, power: 4, health: 3, text: 'Rides the front edge of thunder.' },
  { id: 'thunderroc', name: 'Thunder Roc', element: 'storm', kind: 'creature', cost: 5, power: 5, health: 6, text: 'Its cry arrives before it does.' },
  { id: 'staticfox', name: 'Static Fox', element: 'storm', kind: 'creature', cost: 2, power: 3, health: 2, text: 'Every step crackles.' },
  { id: 'cloudshepherd', name: 'Cloud Shepherd', element: 'storm', kind: 'creature', cost: 2, power: 1, health: 5, text: 'Counts storms, loses none.' },
  { id: 'emberbolt', name: 'Ember Bolt', element: 'ember', kind: 'spell', cost: 2, fx: 'blast', amount: 3, text: 'Deal 3 to a lane (or its hero).' },
  { id: 'tidalsurge', name: 'Tidal Surge', element: 'tide', kind: 'spell', cost: 3, fx: 'draw', amount: 2, text: 'Draw 2 cards. The tide provides.' },
  { id: 'bloom', name: 'Second Bloom', element: 'thorn', kind: 'spell', cost: 2, fx: 'heal', amount: 4, text: 'Restore 4 life to your hero.' },
  { id: 'overcharge', name: 'Overcharge', element: 'storm', kind: 'spell', cost: 2, fx: 'buff', amount: 2, text: 'Give a friendly creature +2/+2.' },
  { id: 'wildfire', name: 'Wildfire', element: 'ember', kind: 'spell', cost: 4, fx: 'blast', amount: 5, text: 'Deal 5 to a lane (or its hero).' },
  { id: 'frostbite', name: 'Deep Chill', element: 'tide', kind: 'spell', cost: 2, fx: 'blast', amount: 2, text: 'Deal 2 to a lane (or its hero).' },
];

export const cardById = (id) => CARDS.find((c) => c.id === id);

// A 24-card deck: all 16 creatures, all 6 spells, and two extra cheap
// creatures, so early turns always have a play.
export function buildDeck(rng) {
  const ids = [];
  for (const c of CARDS) if (c.kind === 'creature') ids.push(c.id);
  for (const c of CARDS) if (c.kind === 'spell') ids.push(c.id);
  ids.push('emberimp', 'acornscout');
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}
