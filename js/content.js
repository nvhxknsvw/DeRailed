// Everything you would want to tweak lives here: places, twists, perks, train cars, characters.

export const BIOMES = {
  meadow:  { name: 'Dandelion Down',  note: 'Soft hills. A kind place to learn.', tree: .15, rock: .11, water: .04, wall: .015,
             ground: ['#4f7f5a', '#588a60', '#477453'], side: '#30503d', leaf: ['#7fb069', '#a3c76d', '#5f9a68'], rock3: '#8d93a8', sky: '#17233f', water3: '#3f7fa6' },
  marsh:   { name: 'Jellycap Marsh',  note: 'Lots of water to bridge. Jellycaps bounce you over things.', tree: .13, rock: .09, water: .15, wall: .01, jelly: .025, mobs: ['glomp'],
             ground: ['#3f6b6a', '#477674', '#386160'], side: '#274847', leaf: ['#c983b8', '#e09cc0', '#a86aa6'], rock3: '#7f8f9c', sky: '#142a38', water3: '#2f8c95' },
  dunes:   { name: 'Whistling Dunes', note: 'Gusts shove people and loose piles. Watch the wind sock.', tree: .11, rock: .16, water: .03, wall: .03, wind: 1, min: 2, ore: 'iron', ridge: ['pit'], bands: 1, mobs: ['sting'],
             ground: ['#b98a5a', '#c49765', '#ab7d50'], side: '#7d5839', leaf: ['#5f9c78', '#77b088', '#4c8468'], rock3: '#b0705a', sky: '#2b2344', water3: '#3b9db0' },
  frost:   { name: 'Frostlight Pass', note: 'Ice slides. Snowdrifts shovel in one hit.', tree: .13, rock: .12, water: .03, wall: .02, ice: .13, drift: .06, mobs: ['brute'],
             ground: ['#a9bfd4', '#b7cbdc', '#9cb3ca'], side: '#6d86a3', leaf: ['#3f7d84', '#4f9296', '#356a74'], rock3: '#71809c', sky: '#16264a', water3: '#2d6ba0' },
  ember:   { name: 'Ember Hollow',    note: 'Vents rumble, then pop. Do not stand on them.', tree: .12, rock: .15, water: .03, wall: .03, vent: .035, min: 2, ore: 'iron', ridge: ['cliff'], bands: 1, mobs: ['cinder'],
             ground: ['#5e4654', '#69505d', '#533d4b'], side: '#38293a', leaf: ['#e0784f', '#ef9a5c', '#c65a4a'], rock3: '#8b7484', sky: '#241733', water3: '#3c86a8' },
  orchard: { name: 'Mothwing Orchard', note: 'Big old trees take longer and drop double.', tree: .16, rock: .11, water: .05, wall: .015, big: .4, puffs: 1, mobs: ['glomp'],
             ground: ['#54608f', '#5f6b9a', '#4a5583'], side: '#343c66', leaf: ['#f0c75e', '#e8a94c', '#c9d67a'], rock3: '#9a8fc0', sky: '#1d1c48', water3: '#4a86c8' },

  // Areas with real terrain. ridge: what crosses the map, ore: the only thing that gets rails past it.
  highland:{ name: 'Stairstep Highlands', note: 'Hills, cliffs and a canyon. Iron gets you through.', min: 1, tree: .13, rock: .12, water: .03, wall: .01, ore: 'iron', ridge: ['hill', 'cliff', 'pit'], bands: 2, mobs: ['bandit'],
             ground: ['#7d8f52', '#8a9c5c', '#718349'], side: '#5c4a38', leaf: ['#c98a3f', '#dba14c', '#a8703a'], rock3: '#a39a88', sky: '#26304f', water3: '#3f8fb0' },
  peaks:   { name: 'Whitecap Peaks', note: 'Snow mountains. Tunnel with iron, watch for snowballs.', min: 2, tree: .12, rock: .11, water: .03, wall: .01, ice: .07, drift: .06, ore: 'iron', ridge: ['hill', 'cliff'], bands: 2, mobs: ['brute'], fall: 1,
             ground: ['#cfdbea', '#dde7f2', '#c0cfe1'], side: '#5f7190', leaf: ['#2f6670', '#3c7a83', '#28565f'], rock3: '#66748f', sky: '#101d3c', water3: '#2b67a8' },
  cavern:  { name: 'Lanternroot Caverns', note: 'Underground and dark. Crystal bridges the chasms.', min: 2, env: 'cave', tree: .13, rock: .16, water: .04, wall: .04, ore: 'crystal', ridge: ['pit', 'cliff'], bands: 2, mobs: ['bat', 'digger'], fall: 1,
             ground: ['#4a4560', '#544e6c', '#403b55'], side: '#2b2740', leaf: ['#5fe0c0', '#8af0d2', '#3fb8a0'], rock3: '#7a7398', sky: '#0d0b1a', water3: '#3a7fc4' },
  works:   { name: 'Buried Clockworks', note: 'An old machine city. Steam vents, and ticks that wind up the train.', min: 4, env: 'cave', tree: .12, rock: .15, water: .04, wall: .03, vent: .03, ore: 'crystal', ridge: ['pit', 'hill'], bands: 2, mobs: ['tick', 'digger'],
             ground: ['#6d5a4a', '#786453', '#614f41'], side: '#3a2f2a', leaf: ['#c98b4a', '#dfa45a', '#a66f3a'], rock3: '#8f9298', sky: '#120e12', water3: '#4a90a8' },
  reef:    { name: 'Sunken Reef', note: 'Underwater. Coral grows over the trenches. Crabs love rails.', min: 3, env: 'sea', tree: .14, rock: .11, water: .04, wall: .015, jelly: .015, ore: 'coral', ridge: ['pit', 'hill'], bands: 2, mobs: ['crab', 'blot'],
             ground: ['#c9b58a', '#d6c398', '#bba67c'], side: '#6f7d72', leaf: ['#3fae7a', '#5cc78c', '#2f8f68'], rock3: '#d9808a', sky: '#0f4a66', water3: '#bff4ff' },
  trench:  { name: 'Midnight Trench', note: 'The deepest water there is. Bring coral and nerve.', min: 5, env: 'sea', tree: .13, rock: .13, water: .04, wall: .03, vent: .02, ore: 'coral', ridge: ['pit', 'cliff'], bands: 3, mobs: ['blot', 'crab'],
             ground: ['#3d4a72', '#47547e', '#344066'], side: '#1f2848', leaf: ['#e05fa8', '#f07fbf', '#b8468a'], rock3: '#5f6f9c', sky: '#061a33', water3: '#8fe6ff' },
  isles:   { name: 'Cloudstep Isles', note: 'Floating islands with a lot of nothing between them.', min: 3, env: 'sky', tree: .13, rock: .11, water: .04, wall: .01, jelly: .015, wind: 1, ore: 'crystal', ridge: ['pit', 'pit', 'hill'], bands: 3, mobs: ['glint'],
             ground: ['#8fc3a8', '#9dd0b5', '#80b59a'], side: '#a8785f', leaf: ['#fff0f4', '#ffd9e4', '#e8b8d0'], rock3: '#b9a8d8', sky: '#4a5fa8', water3: '#5fb8f0' },
  hush:    { name: 'Hushwood', note: 'Something here keeps sipping the Sun\u2019s water.', min: 4, tree: .17, rock: .12, water: .05, wall: .03, ore: 'iron', ridge: ['hill', 'pit'], bands: 2, mobs: ['hush', 'bandit'],
             ground: ['#4b4a5e', '#55546a', '#424153'], side: '#2c2b3c', leaf: ['#7a5fa8', '#9278c0', '#5f488a'], rock3: '#6f7f86', sky: '#14121f', water3: '#4f9a8a' },
};
export const ORES = { iron: 'iron', crystal: 'crystal', coral: 'coral' };

// Creatures. hp is how many bonks they take; every: seconds between visits.
export const MOBS = {
  puff:   { name: 'Pilferpuff',  hp: 1, note: 'Pilferpuffs carry off loose piles. Run into them.' },
  bandit: { name: 'Bandit',      hp: 3, note: 'Bandits! They unhook your last car in 5 seconds. Bonk them.' },
  brute:  { name: 'Brrute',      hp: 4, note: 'A Brrute throws snowballs. Keep moving or go bonk it.' },
  bat:    { name: 'Gloomflap',   hp: 1, note: 'Gloomflaps knock things out of your hands.' },
  digger: { name: 'Digger',      hp: 2, note: 'Diggers push up rocks in front of the track.' },
  tick:   { name: 'Cog Tick',    hp: 2, note: 'Cog Ticks wind up the engine and make it faster.' },
  crab:   { name: 'Snipper',     hp: 2, note: 'A Snipper is after your last rail.' },
  blot:   { name: 'Blot',        hp: 2, note: 'Blots squirt ink on your screen.' },
  glint:  { name: 'Glintbird',   hp: 1, note: 'Glintbirds snatch finished rails from the forge.' },
  hush:   { name: 'Hushling',    hp: 1, note: 'Hushlings drink the Sun\u2019s water. Chase them off.' },
  glomp:  { name: 'Glomp',       hp: 2, note: 'A Glomp sticks to you and slows you down. Dash to shake it.' },
  sting:  { name: 'Sandsnip',    hp: 2, note: 'Sandsnips sting. Dash into them first.' },
  cinder: { name: 'Cinderling',  hp: 1, note: 'Cinderlings burn the wood in your forge.' },
  boss:   { name: 'Grumblemoth', hp: 14, note: 'The Grumblemoth wants the Sun. Bonk it when it lands, or throw things at it.' },
};

export const TWISTS = {
  calm:     { name: 'Quiet night',      note: 'Nothing strange. Probably.', bonus: 0 },
  hurry:    { name: 'Running late',     note: 'The train rolls 15% faster.', bonus: 2 },
  puffs:    { name: 'Pilferpuff party', note: 'Fluffy thieves come twice as often.', bonus: 1 },
  thirsty:  { name: 'Heat wave',        note: 'The Sun gets thirsty much faster.', bonus: 1 },
  lamps:    { name: 'Lamp festival',    note: 'Five lost lamps instead of two.', bonus: 0 },
  dense:    { name: 'Overgrown',        note: 'More to chop, more to mine, less room.', bonus: 1 },
  floaty:   { name: 'Low gravity',      note: 'Dashes and throws go much farther.', bonus: 0 },
  fog:      { name: 'Thick fog',        note: 'You can only see near the Sun.', bonus: 1 },
  gang:     { name: 'Wanted posters',   note: 'Bandits ride with this one. They pay if you win.', bonus: 2 },
  meteors:  { name: 'Falling stars',    note: 'Stars crash down and leave treasure.', bonus: 1 },
  crates:   { name: 'Lost luggage',     note: 'Mystery crates all over the place.', bonus: 0 },
  stocked:  { name: 'Generous start',   note: 'The forge starts full.', bonus: 0 },
};

// speed: hexes per second at the first stop. grow: every stop multiplies the speed by this, forever.
export const DIFFS = {
  chill:   { name: 'Chill',   note: 'Gentle climb, 7% faster each stop. Retry for free.', speed: .17, grow: 1.07, brake: 11, tries: Infinity },
  regular: { name: 'Regular', note: '11% faster each stop, and it never stops climbing. 3 retries.', speed: .23, grow: 1.11, brake: 8, tries: 3 },
  wild:    { name: 'Wild',    note: '15% faster each stop. 1 retry. Good luck.', speed: .3, grow: 1.15, brake: 5, tries: 1 },
};
export const MODES = {
  belt:   { name: 'Tool belts',  note: 'Your tool stays with you, and your canteen fills itself.' },
  shared: { name: 'One of each', note: 'One axe, one pickaxe, one bucket for the whole crew. Pick them up to use them. One thing in your hands at a time.' },
};
export const TRIP = 10; // stops to Daybreak Terminal

// Perks belong to one player at a time. v[level-1] is the number the rules use.
export const PERKS = {
  pockets: { name: 'Deep Pockets',     v: [1, 2, 3],       txt: v => `Carry ${v} more of everything` },
  zoom:    { name: 'Zoomies',          v: [.1, .17, .24],  txt: v => `Run ${pc(v)} faster` },
  lumber:  { name: 'Splinter Fan',     v: [.3, .55, .8],   txt: v => `Chop ${pc(v)} faster` },
  miner:   { name: 'Rock Grudge',      v: [.3, .55, .8],   txt: v => `Mine ${pc(v)} faster` },
  arms:    { name: 'Noodle Arms',      v: [.35, .6, .9],   txt: v => `Reach ${v} of a tile farther` },
  dash:    { name: 'Spring Heels',     v: [.35, .55, .7],  txt: v => `Dash recharges ${pc(v)} sooner` },
  camel:   { name: 'Camel Cousin',     v: [1, 2, 3],       txt: v => `Canteen holds ${v} extra pour${v > 1 ? 's' : ''}`, belt: 1 },
  lucky:   { name: 'Lucky Splinter',   v: [.25, .4, .55],  txt: v => `${pc(v)} chance a tree drops one extra wood` },
  geode:   { name: 'Geode Nose',       v: [.25, .4, .55],  txt: v => `${pc(v)} chance a rock drops one extra stone` },
  scary:   { name: 'Big Scary Face',   v: [2.5, 3.5, 5],   txt: v => `Pilferpuffs panic ${v} tiles from you` },
  raft:    { name: 'Raft Brain',       v: [1, 2, 3],       txt: v => `Each bridge wood covers ${v} extra tile${v > 1 ? 's' : ''}` },
  cannon:  { name: 'Cannon Arm',       v: [2, 3, 5],       txt: v => `Throw ${v} tiles farther` },
  popcorn: { name: 'Popcorn Pockets',  v: [10, 8, 6],      txt: v => `Every ${v}th thing you gather pops out a finished rail` },
  sunny:   { name: "Sun's Favorite",   v: [.2, .3, .4],    txt: v => `Run ${pc(v)} faster near the train` },
  owl:     { name: 'Night Owl',        v: [.4, .6, .9],    txt: v => `Gather ${pc(v)} faster far from the train` },
  roll:    { name: 'On a Roll',        v: [4, 3, 2],       txt: v => `Every ${v}th tree or rock breaks in one hit` },
  calm:    { name: 'Train Whisperer',  v: [.4, .6, .75],   txt: v => `Brakes wear ${pc(v)} slower while you stand by the engine` },
  bonk:    { name: 'Heavy Bonk',       v: [1, 2, 3],       txt: v => `Hit creatures ${v} harder` },
  goat:    { name: 'Mountain Goat',    v: [.15, .3],       txt: v => `Run up hills at full speed, and ${pc(v)} faster on top` },
  span:    { name: 'Bridge Brain',     v: [1, 2],          txt: v => `Each iron, crystal or coral builds ${v} extra tile${v > 1 ? 's' : ''}` },
  boom:    { name: 'Boom Pocket',      v: [1, 2, 3],       txt: v => `Start every stop with ${v} dynamite` },
  prospect:{ name: 'Prospector',       v: [.3, .5, .7],    txt: v => `${pc(v)} chance an ore drops one extra` },
  axe2:    { name: 'Spare Axe',        v: [1, 2],          txt: v => `The crew gets ${v} extra axe${v > 1 ? 's' : ''}`, shared: 1 },
  pick2:   { name: 'Spare Pickaxe',    v: [1, 2],          txt: v => `The crew gets ${v} extra pickaxe${v > 1 ? 's' : ''}`, shared: 1 },
  pail2:   { name: 'Spare Bucket',     v: [1],             txt: () => 'The crew gets a second bucket', shared: 1 },
  shoes:   { name: 'Soft Shoes',       v: [1],             txt: () => 'Ice, wind and vents do nothing to you' },
  mitts:   { name: 'Sticky Mitts',     v: [1.4, 2, 2.8],   txt: v => `Matching loose piles jump to you from ${v} tiles away` },
  hands:   { name: 'Two-Handed',       v: [1],             txt: () => 'Carry the axe and the pickaxe at once', min: 3, belt: 1 },
  acorn:   { name: 'Acorn Thumb',      v: [.3, .5, .7],    txt: v => `${pc(v)} of trees you chop grow back` },
  forge:   { name: 'Bellows Buddy',    v: [.4, .7, 1],     txt: v => `Forge works ${pc(v)} faster while you stand by it` },
  lamp:    { name: 'Lamplighter',      v: [1, 2],          txt: v => `Lost lamps give ${v} extra spark${v > 1 ? 's' : ''}` },
  duo:     { name: 'High Fiver',       v: [.25, .4, .55],  txt: v => `You and anyone beside you gather ${pc(v)} faster` },
};
const pc = v => Math.round(v * 100) + '%';

// Crew purchases, paid with shared sparks. car:true adds a visible car to the train.
export const CARS = {
  hopper:  { name: 'Bigger Hopper',   cost: 2, v: [9, 12, 16], base: 6,    txt: v => `Forge holds ${v} wood and ${v} stone` },
  rack:    { name: 'Longer Rack',     cost: 2, v: [8, 11, 15], base: 5,    txt: v => `Forge stacks ${v} finished rails` },
  bellows: { name: 'Hot Bellows',     cost: 3, v: [1.6, 1.2, .85], base: 2.1, txt: v => `One rail every ${v} seconds` },
  brakes:  { name: 'Long Brakes',     cost: 2, v: [4, 8, 12],  base: 0,    txt: v => `${v} more seconds before a derail` },
  gears:   { name: 'Lazy Gears',      cost: 3, v: [.07, .13, .18], base: 0, txt: v => `Train rolls ${pc(v)} slower` },
  magnet:  { name: 'Magnet Car',      cost: 3, car: 1, v: [2.2, 3.2, 4.4], txt: v => `Pulls loose wood and stone from ${v} tiles into the forge` },
  saw:     { name: 'Beaver Car',      cost: 4, car: 1, v: [6, 4.2, 3],  txt: v => `Chews a nearby tree every ${v} seconds` },
  drill:   { name: 'Woodpecker Drill', cost: 4, car: 1, v: [6, 4.2, 3], txt: v => `Cracks a nearby rock every ${v} seconds` },
  sling:   { name: 'Rail Slinger',    cost: 5, car: 1, v: [15, 11, 8],  txt: v => `Lays a rail by itself every ${v} seconds if the way is clear` },
  icecream:{ name: 'Ice Cream Cart',  cost: 3, car: 1, v: [.4, .65, .85], txt: v => `The Sun gets thirsty ${pc(v)} slower` },
  green:   { name: 'Greenhouse Car',  cost: 4, car: 1, v: [15, 11, 8],  txt: v => `Grows one wood for the forge every ${v} seconds` },
  hen:     { name: 'Pebble Hen Coop', cost: 4, car: 1, v: [15, 11, 8],  txt: v => `The hens lay one stone every ${v} seconds` },
  juke:    { name: 'Jukebox Car',     cost: 3, car: 1, v: [.15, .24, .33], txt: v => `Everyone near the train runs ${pc(v)} faster` },
  scare:   { name: 'Scarecrow Car',   cost: 2, car: 1, v: [5, 8, 12],   txt: v => `Pilferpuffs stay ${v} tiles from the train` },
  cannon:  { name: 'Pea Cannon Car',  cost: 4, car: 1, v: [4, 2.6, 1.6], txt: v => `Shoots the nearest creature every ${v} seconds` },
  goose:   { name: 'Guard Goose',      cost: 3, car: 1, v: [2, 3.5, 6],  txt: v => `Honks. Bandits need ${v} more seconds to unhook a car` },
  crane:   { name: 'Magpie Crane',     cost: 4, car: 1, v: [9, 6, 4],    txt: v => `Digs a nearby ore every ${v} seconds` },
  tinker:  { name: 'Spare Robot',     cost: 5, v: [1, 2],  base: 0,     txt: v => `${v} extra robot helper${v > 1 ? 's' : ''} on the crew` },
};
export const MAXCARS = 7;

export const SPECIES = {
  capy:   'Capybara',  axo:   'Axolotl',   goose: 'Goose',     frog:  'Frog',
  coon:   'Raccoon',   shroom:'Mushroom',  cactus:'Cactus',    toast: 'Toaster',
  teapot: 'Teapot',    moth:  'Moth',      spud:  'Potato',    sock:  'Haunted Sock',
  yak:    'Yak',       snail: 'Snail',     bat:   'Bat',       cloud: 'Rain Cloud',
  octo:   'Octopus',   bun:   'Bunny',     cheese:'Cheese',    robot: 'Robot',
};
export const COLORS = ['#c98f5e', '#f49fb0', '#f6f0df', '#7cc06a', '#8a8fa3', '#e85d4e', '#4fa38c', '#f5b83d', '#5b8def', '#b18ae0', '#5c4a44', '#ff8a4c', '#3fc1c9', '#e6559b', '#39415f', '#d8e26b'];
export const HATS = { none: 'No hat', cap: 'Conductor', cone: 'Traffic cone', crown: 'Crown', chef: 'Chef', sprout: 'Sprout', bucket: 'Bucket', top: 'Top hat', prop: 'Propeller', party: 'Party', egg: 'Fried egg', horns: 'Horns', beanie: 'Beanie', halo: 'Halo', duck: 'Tiny duck', antenna: 'Antenna', miner: 'Miner lamp', cake: 'Cupcake' };
export const FACES = { dot: 'Happy', sleepy: 'Sleepy', wide: 'Startled', angry: 'Determined', wink: 'Wink', shades: 'Shades', cyclops: 'One eye', star: 'Starstruck', specs: 'Glasses', dizzy: 'Dizzy' };
export const EXTRAS = { none: 'Nothing', scarf: 'Scarf', cape: 'Cape', pack: 'Backpack', wings: 'Paper wings', bow: 'Bow tie', key: 'Wind-up key', stache: 'Mustache', balloon: 'Balloon' };
export const DANCES = { bop: 'Bop', spin: 'Spin', worm: 'Wiggle', jump: 'Jump' };
export const EMOTES = [['🪵', 'Need wood!'], ['🪨', 'Need stone!'], ['🛤️', 'Lay rails!'], ['💧', 'Water the Sun!'], ['👾', 'Fight them!'], ['🙌', 'Nice one!'], ['😂', 'Haha!'], ['💃', 'Dance!']];

export function randomLook(r = Math.random) {
  const pick = o => { const k = Object.keys(o); return k[Math.floor(r() * k.length)]; };
  const c = () => Math.floor(r() * COLORS.length);
  return { s: pick(SPECIES), c: c(), d: c(), h: pick(HATS), f: pick(FACES), x: pick(EXTRAS), m: pick(DANCES) };
}
export function cleanLook(l) {
  l = l && typeof l === 'object' ? l : {};
  const has = (o, k, d) => Object.hasOwn(o, k) ? k : d;
  const ci = v => Number.isInteger(v) && v >= 0 && v < COLORS.length ? v : 0;
  return { s: has(SPECIES, l.s, 'capy'), c: ci(l.c), d: ci(l.d), h: has(HATS, l.h, 'none'), f: has(FACES, l.f, 'dot'), x: has(EXTRAS, l.x, 'none'), m: has(DANCES, l.m, 'bop') };
}
