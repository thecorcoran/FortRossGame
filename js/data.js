/* Fort Ross: Thirty Years at Metini — game data (peoples, knowledge, units, map, years, almanac)
   Everything a modder might want to tune lives in this file. */
(function (root) {
'use strict';
const D = {};

D.FIRST_YEAR = 1812;
D.TURNS = 30;               // 1812 … 1841, one turn per year

/* ------------------------------------------------------------------ peoples */
D.PEOPLES = {
  rac: {
    id: 'rac', name: 'Russian-American Company', short: 'The Company', color: '#c23a2e', dark: '#7e1f18', light: '#f0b7a6',
    leader: 'Ivan Kuskov', home: 'Ross', start: 'council',
    pitch: 'Carpenters, clerks and a long supply line. You came for otter and for wheat to feed Alaska.',
    traits: ['Begins with Council', 'A supply ship from Sitka brings +1 goods a year', 'Brigs, cannon and stockades cost a third less'],
    aggr: 0.20
  },
  kash: {
    id: 'kash', name: 'Kashaya Pomo', short: 'The Kashaya', color: '#e2952b', dark: '#93590c', light: '#ffe0a8',
    leader: 'Chu-gu-an, Amattan and Gem-le-le', home: 'Metini', start: 'gather',
    pitch: 'The People From the Top of the Land. This is home; everyone else is a guest, and guests need managing.',
    traits: ['Begins with Gathering', 'Accords with villages cost 1 less', 'Forest never slows you, and you see farther'],
    aggr: 0.10
  },
  artel: {
    id: 'artel', name: 'Alutiiq & Unangan Artel', short: 'The Artel', color: '#1e97a3', dark: '#0e5a62', light: '#b3e6e6',
    leader: 'Malikhnak Matvei', home: 'Bodega Head', start: 'boats',
    pitch: 'The finest sea hunters in the world, a thousand miles from Kodiak. What if you had come here for yourselves?',
    traits: ['Begins with Boats', 'Boats go 1 farther and fight at full strength', '+1 goods from every otter hunt'],
    aggr: 0.13
  },
  cali: {
    id: 'cali', name: 'Alta California', short: 'The Californios', color: '#4460b4', dark: '#22346e', light: '#c4cff2',
    leader: 'Gabriel Moraga', home: 'San Rafael', start: 'horse',
    pitch: 'Lancers, friars and longhorn cattle on the far edge of New Spain. Uninvited neighbors have just moved in.',
    traits: ['Begins with Horsemanship', 'Riders hit harder', 'Ranches cost 1 less'],
    aggr: 0.26
  }
};
D.ORDER = ['rac', 'kash', 'artel', 'cali'];

/* ---------------------------------------------------------------- knowledge */
// cost = 4 + tier × (settlements you hold + 1) + what you already know
D.TECHS = {
  gather:  { b: 'Land', t: 1, name: 'Gathering', icon: 'acorn', does: 'Gather acorns and seed for population.', note: 'Acorns were the staple of central California: stored for years, leached of tannin, cooked in watertight baskets with hot stones.' },
  farm:    { b: 'Land', t: 2, req: 'gather', name: 'Farming', icon: 'farm', does: 'Plant farms on good soil (+2 population).', note: 'Coastal fog brought wheat rust to the fields at Ross. The better harvests came from ranches inland.' },
  tend:    { b: 'Land', t: 2, req: 'gather', name: 'Tended Fire', icon: 'seed', does: 'Burn an empty meadow or oak hill so new food grows there.', note: 'Native Californians set small, regular fires to keep meadows open, seed plentiful and basket sedge straight.' },
  mill:    { b: 'Land', t: 3, req: 'farm', name: 'Milling', icon: 'mill', does: 'Build a windmill: +1 population for each farm beside it.', note: 'The windmills at Ross are counted as the first in California.' },

  hunt:    { b: 'Forest', t: 1, name: 'Hunting', icon: 'elk', does: 'Hunt elk for population.', note: 'Tule elk once grazed the coastal prairie in herds of hundreds.' },
  marks:   { b: 'Forest', t: 2, req: 'hunt', name: 'Marksmen', icon: 'u_shooter', does: 'Train marksmen, who strike from two tiles away.', note: 'A flintlock misfires in wet fog. A bow does not.' },
  saw:     { b: 'Forest', t: 2, req: 'hunt', name: 'Sawyers', icon: 'sawyer', does: 'Set sawyers’ camps in forest (+1 population).', note: 'Planks were ripped by hand over a saw pit, one man above and one below in the dust.' },
  carp:    { b: 'Forest', t: 3, req: 'saw', name: 'Carpentry', icon: 'workshop', does: 'Build a workshop: +1 population for each sawyers’ camp beside it.', note: 'Ross sold barrels, wheels, plows and even prefabricated houses to the Californians.' },

  boats:   { b: 'Sea', t: 1, name: 'Boats', icon: 'fish', does: 'Fish. Cross shallow water. Hunt sea otter.', note: 'A baidarka is sea-lion skin over a light wooden frame, sewn to fit the man who paddles it.' },
  sea:     { b: 'Sea', t: 2, req: 'boats', name: 'Seafaring', icon: 'boat', does: 'Sail deep water, and travel 1 farther by sea.', note: 'Hunters from Ross crossed open ocean to the Farallon Islands in kayaks.' },
  zapusk:  { b: 'Sea', t: 2, req: 'boats', name: 'Closed Season', icon: 'otter', does: 'Otters in your waters recover twice as fast. Each full raft pays 1 goods a year.', note: 'In Alaska the Company learned, late, to close hunting grounds and let them rest. The Russian word was zapusk.' },
  ship:    { b: 'Sea', t: 3, req: 'sea', name: 'Shipyard', icon: 'u_brig', does: 'Launch brigs from any coastal settlement.', note: 'Four ships went down the ways at Ross: Rumiantsev, Buldakov, Volga and Kiakhta. Green oak rotted them within a few years.' },

  horse:   { b: 'Range', t: 1, name: 'Horsemanship', icon: 'u_rider', does: 'Train riders, who move twice as far and can ride off after striking.', note: 'Californio riders were admired by nearly every foreign visitor who wrote about them.' },
  ranch:   { b: 'Range', t: 2, req: 'horse', name: 'Ranching', icon: 'ranch', does: 'Fence ranches on open grass (+1 population).', note: 'In the end cattle did better than wheat at Ross. Livestock was much of what Sutter bought.' },
  trail:   { b: 'Range', t: 2, req: 'horse', name: 'Pack Trails', icon: 'trail', does: 'Forests and rivers no longer stop you. Each trade road pays 1 more.', note: 'The Kashaya already had trails from ridge to river to shore; most later roads followed them.' },
  hide:    { b: 'Range', t: 3, req: 'ranch', name: 'Hide Trade', icon: 'tannery', does: 'Build a tannery: +1 goods a year for each ranch beside it.', note: 'Dried hides were called “California banknotes.” They bought almost everything that came by sea.' },

  council: { b: 'House', t: 1, name: 'Council', icon: 'u_envoy', does: 'Send envoys to open trade roads. Accords cost 1 less.', note: 'At Ross, interpreters mattered more than muskets. Much of what the peoples knew of each other passed through a few families.' },
  stock:   { b: 'House', t: 2, req: 'council', name: 'Stockades', icon: 'wall', does: 'Raise stockades around settlements. Train guards.', note: 'The walls of Ross were redwood, with a blockhouse at two corners. They were never attacked.' },
  kin:     { b: 'House', t: 2, req: 'council', name: 'Kinship', icon: 'hut', does: '+1 population everywhere, now. Accords cost 1 less.', note: 'In the 1820 census most Native Californian women in the settlement’s mixed households lived with Kodiak men.' },
  foundry: { b: 'House', t: 3, req: 'stock', name: 'Artillery', icon: 'u_cannon', does: 'Train cannon crews, who strike from three tiles away.', note: 'Ross mounted cannon in both blockhouses. They fired salutes.' },
  science: { b: 'House', t: 3, req: 'kin', name: 'Natural Science', icon: 'story', does: 'Every landmark you have reached pays 1 goods a year and 60 Legacy.', note: 'Chamisso, Eschscholtz, Chernykh and Voznesenskii all worked around Ross. The poppy’s Latin name comes from that circle.' }
};
D.BRANCHES = ['Land', 'Forest', 'Sea', 'Range', 'House'];

/* -------------------------------------------------------------------- units */
D.UNITS = {
  hand:    { cost: 2, hp: 10, a: 2, d: 2, m: 1, r: 1 },
  rider:   { cost: 3, hp: 10, a: 2, d: 1, m: 2, r: 1, tech: 'horse', escape: true },
  shooter: { cost: 3, hp: 10, a: 2, d: 1, m: 1, r: 2, tech: 'marks' },
  guard:   { cost: 3, hp: 15, a: 1.5, d: 3, m: 1, r: 1, tech: 'stock' },
  envoy:   { cost: 4, hp: 10, a: 0, d: 1, m: 2, r: 1, tech: 'council', civil: true },
  cannon:  { cost: 8, hp: 10, a: 4, d: 0.5, m: 1, r: 3, tech: 'foundry', slow: true },
  brig:    { cost: 12, hp: 20, a: 3, d: 3, m: 3, r: 2, tech: 'ship', sea: true },
  great:   { cost: 10, hp: 32, a: 4, d: 3, m: 1, r: 1, special: true }
};
D.UNIT_NAMES = {
  rac:   { hand: 'Promyshlennik', rider: 'Courier', shooter: 'Musketeer', guard: 'Sentry', envoy: 'Interpreter', cannon: 'Gun crew', brig: 'Ross-built brig', great: 'Blockhouse Company' },
  kash:  { hand: 'Ridge band', rider: 'Rider', shooter: 'Bowman', guard: 'Elkhide guard', envoy: 'Speaker', cannon: 'Gun crew', brig: 'Brig', great: 'The Gathered Villages' },
  artel: { hand: 'Hunter', rider: 'Rider', shooter: 'Dart thrower', guard: 'Slat-armor guard', envoy: 'Toion’s envoy', cannon: 'Gun crew', brig: 'Brig', great: 'Great baidara crew' },
  cali:  { hand: 'Soldado', rider: 'Lancer', shooter: 'Fusilero', guard: 'Leatherjacket', envoy: 'Padre', cannon: 'Artillero', brig: 'Coast brig', great: 'Presidio Company' }
};
D.UNIT_BLURB = {
  hand: 'Explores, claims and fights.', rider: 'Fast. Can ride away after striking.', shooter: 'Strikes from two tiles away.',
  guard: 'Hard to shift.', envoy: 'Opens a trade road with another people. Cannot fight.', cannon: 'Strikes from three tiles away. Helpless up close.',
  brig: 'A warship. Water only.', great: 'The pride of your people.'
};

/* ---------------------------------------------------------------- resources & works */
D.WORKS = {
  gather:   { name: 'Gather', cost: 2, pop: 1, tech: 'gather' },
  hunt:     { name: 'Hunt elk', cost: 2, pop: 1, tech: 'hunt' },
  fish:     { name: 'Fish', cost: 2, pop: 1, tech: 'boats' },
  otter:    { name: 'Hunt otter', cost: 0, pop: 0, tech: 'boats' },
  farm:     { name: 'Plant farm', cost: 5, pop: 2, tech: 'farm' },
  sawyer:   { name: 'Sawyers’ camp', cost: 3, pop: 1, tech: 'saw' },
  ranch:    { name: 'Fence ranch', cost: 4, pop: 1, tech: 'ranch' },
  tend:     { name: 'Tend with fire', cost: 2, pop: 0, tech: 'tend' },
  mill:     { name: 'Windmill', cost: 5, pop: 0, tech: 'mill', by: 'farm' },
  workshop: { name: 'Workshop', cost: 5, pop: 0, tech: 'carp', by: 'sawyer' },
  tannery:  { name: 'Tannery', cost: 5, pop: 0, tech: 'hide', by: 'ranch' }
};
D.TERRAIN = {
  '=': { name: 'Open ocean', water: true, deep: true },
  '-': { name: 'Kelp shallows', water: true },
  'p': { name: 'Coastal prairie', h: 0.30 },
  'g': { name: 'Valley grass', h: 0.24 },
  'o': { name: 'Oak hills', h: 0.42 },
  'f': { name: 'Redwood forest', h: 0.36, stop: true, cover: true },
  'm': { name: 'Mountain', h: 0.50, stop: true, high: true, cover: true },
  'r': { name: 'River', h: 0.10, stop: true }
};
D.RES = {
  acorn: { name: 'Acorn oaks' }, seed: { name: 'Seed meadow' }, elk: { name: 'Elk' }, fish: { name: 'Fish run' },
  otter: { name: 'Sea otters' }, soil: { name: 'Good soil' }
};

/* ------------------------------------------------------------------- deeds */
D.DEEDS = {
  accord:  { name: 'Many Houses', need: 'Hold 4 settlements', work: 'Gathering house' },
  trade:   { name: 'Open Roads', need: 'Keep 3 trade roads', work: 'Fairground' },
  learned: { name: 'Long Memory', need: 'Learn 11 kinds of knowledge', work: 'Weather station' },
  seen:    { name: 'Far Sight', need: 'See three quarters of the coast', work: 'Signal beacon' },
  peace:   { name: 'Quiet Years', need: 'Go 12 years together without war', work: 'Orchard' }
};

/* --------------------------------------------------------------------- map */
// North is up. A squeezed and simplified Sonoma–Marin coast.
D.MAP = [
  '=-prrfffogoommgogg',
  '=-ppfffogoomogggro',
  '==-pffofoogfogrrgo',
  '==--pffooffoogrgog',
  '===-ppfffofooggrgo',
  '===--pfpffoogorgog',
  '====-ppffofoggrogm',
  '=====-pffoofogrgmm',
  '=====--pffoogrrgog',
  '======-prrorrrgogo',
  '======--pgogogogog',
  '=======-ppgoggogog',
  '======--p-gggoggro',
  '=======--pggogrggg',
  '==-=====-pgoggogrm',
  '=-p-=====-pgoggr--',
  '==-==-p-=--pfg----',
  '========-==-------'
];
D.STARTS = { rac: [6, 7], kash: [9, 4], artel: [8, 12], cali: [13, 14] };
D.SITES = [
  [3, 1, 'Qowishal', 'village', 'Kashaya and Central Pomo country at the mouth of the Gualala.'],
  [5, 4, 'Danaka', 'village', 'A Kashaya place on the bluffs, near today’s Stewarts Point.'],
  [13, 1, 'Makahmo', 'village', 'Southern Pomo country, near today’s Cloverdale.'],
  [16, 2, 'Shokowa', 'village', 'Central Pomo country, near today’s Hopland.'],
  [12, 5, 'Mihilakawna', 'village', 'Southern Pomo country along Dry Creek.'],
  [16, 6, 'Mutistul', 'village', 'Wappo country, below Mount Saint Helena.'],
  [15, 10, 'Bitakomtara', 'village', 'Southern Pomo country on the Santa Rosa plain.'],
  [16, 13, 'Huichi', 'village', 'Coast Miwok country in the Sonoma valley.'],
  [10, 15, 'Olema', 'village', 'Coast Miwok country at the head of Tomales Bay.'],
  [11, 10, 'Slavianka', 'open', 'Good bottomland by the river the Company called Slavianka.'],
  [2, 15, 'Farallones', 'open', 'Bare rock, seals and seabirds, far out in the fog.']
];
D.STORIES = [
  [17, 7, 'Mount Saint Helena', 'In 1841 Voznesenskii and Chernykh climbed this peak and left a copper plate on the summit.'],
  [4, 3, 'Salt Point', 'Salt gathered from the rocks here was used at home and traded inland for generations.'],
  [15, 4, 'The Steaming Canyon', 'Hot springs break from the hillside. People came here for healing long before anyone called it the Geysers.'],
  [6, 16, 'Point Reyes', 'Fog, cliffs and a graveyard of ships. The Coast Miwok met Drake’s men somewhere near here in 1579.'],
  [10, 8, 'The Old Trees', 'Some of these redwoods were already old when the Magna Carta was signed.'],
  [13, 11, 'The Laguna', 'Every winter the plain becomes a lake, and the sky fills with geese.']
];

/* ------------------------------------------------------------------- years */
// eff keys: g goods, pop (capital), popAll, lg legacy, t:{people:n} trust, tAll, unit, ottersMine, reveal
D.YEARS = {
  1813: { title: 'Moraga comes back', text: 'Lieutenant Gabriel Moraga looked over the new fort last year and reported it to San Francisco. Now he returns, driving horses and cattle north. Trade with foreigners is forbidden. He has brought the herd anyway.',
    a: ['Buy the herd', { g: -3, pop: 2 }], b: ['Feast him and send him home', { g: -1, t: { cali: 2 } }] },
  1814: { title: 'An order, and a peach tree', text: 'Mexico City orders the Company to leave. Nobody leaves, and the trade goes on. On the hill above the fort someone plants a peach tree, the first of an orchard.',
    a: ['Plant one too', { pop: 1 }] },
  1815: { title: 'Hunters taken', text: 'Far to the south, Spanish soldiers seize a party of the Company’s Alaska Native hunters. Some will be held for years.',
    a: ['Pay toward their release', { g: -2, lg: 50, t: { artel: 2 } }], b: ['It is not our quarrel', {}] },
  1816: { title: 'The Rurik drops anchor', text: 'A Russian ship on a voyage round the world stops at San Francisco. Its naturalist, Chamisso, picks an orange flower and names it for his friend the ship’s doctor: Eschscholzia californica, the California poppy.',
    a: ['Send them specimens', { g: -2, lg: 90 }], b: ['Sell them provisions', { g: 3 }] },
  1817: { title: 'The meeting at Metini', text: 'Chu-gu-an, Amattan, Gem-le-le and others come to the fort. Captain Hagemeister thanks them for the use of the land and gives out presents and a silver medal. Only the Company’s account of that day was put on paper.',
    a: ['Come, and bring presents', { g: -2, tAll: 1, lg: 30 }], b: ['Stay home and mind the harvest', { g: 1, pop: 1 }] },
  1818: { title: 'Sails off Monterey', text: 'The Rumiantsev is launched at Ross, the first of four. In November the privateer Bouchard burns Monterey, and every settlement on the coast looks to its walls.',
    a: ['Call up a band', { g: -1, unit: 'hand' }], b: ['Trust to the fog', { g: 1 }] },
  1820: { title: 'Wreck at Point Arena', text: 'The Company’s ship Il’mena runs aground on June 30, coming down from Sitka. Everyone gets ashore alive, and most of the cargo is saved.',
    a: ['Help carry the cargo', { g: 4 }], b: ['Take in the crew', { t: { rac: 2 }, lg: 40 }] },
  1821: { title: 'Kuskov goes home', text: 'After thirty years in America, Ivan Kuskov hands over the fort he built and starts the long journey back to Totma. He is remembered as a careful man who kept the peace.',
    a: ['Wish him well', { lg: 20 }] },
  1822: { title: 'A new flag', text: 'Word arrives that Mexico is independent of Spain. The old ban on foreign trade falls away, and foreign ships crowd in after the hides.',
    a: ['Load the carts', { g: 4 }] },
  1824: { title: 'Green timber', text: 'The Kiakhta slides into the cove, the last ship built at Ross. The oak was cut and used unseasoned. The carpenters know what that means.',
    a: ['Season the timber properly', { g: -3, popAll: 1 }], b: ['Launch now, sell now', { g: 3 }] },
  1828: { title: 'A Frenchman with a sketchbook', text: 'Captain Duhaut-Cilly visits Ross and draws it: the roofs, the stockade, the chapel’s little towers. It becomes one of the best-known pictures of the place.',
    a: ['Sit for him', { lg: 40 }] },
  1830: { title: 'Fewer every year', text: 'The hunters go farther and stay out longer, and come back with less. Old men say they used to see rafts of otter you could nearly walk across.',
    a: ['Let the waters rest', { g: -2, ottersMine: 1, lg: 40 }], b: ['Hunt while there is something to hunt', { g: 5, ottersMine: -1 }] },
  1832: { title: 'Trappers from the north', text: 'A Hudson’s Bay Company brigade under John Work and Michel Laframboise passes near Ross: trappers, wives, children and tired horses.',
    a: ['Trade for traps and blankets', { g: 3 }], b: ['Feed them', { g: -1, lg: 50 }] },
  1833: { title: 'Baron Wrangell asks about wages', text: 'The governor from Sitka inspects Ross. He writes that the Indian harvesters are badly fed, badly paid and sometimes marched in by force, and that this is both wrong and foolish.',
    a: ['Pay the harvesters fairly', { g: -4, t: { kash: 3 }, lg: 80 }], b: ['The harvest cannot wait', { g: 2, t: { kash: -3 } }] },
  1834: { title: 'The missions are broken up', text: 'Mexico closes the missions. The land was meant to go to the people who had worked it. Most of it goes to ranchers.',
    a: ['Take in those who come', { popAll: 1, g: -2 }], b: ['Buy the scattered cattle', { g: -1, pop: 2 }] },
  1836: { title: 'A priest and an agronomist', text: 'Father Ioann Veniaminov spends the summer at Ross; he is happiest learning languages and mending clocks. The same year Yegor Chernykh arrives with new ideas about wheat, and later builds a threshing machine.',
    a: ['Build the thresher', { g: -4, popAll: 1 }], b: ['Listen to the priest', { lg: 70 }] },
  1838: { title: 'The smallpox year', text: 'The sickness has come ashore and is moving inland from house to house. In some valleys most of the people will die. Vaccine exists, but there is not much of it.',
    a: ['Bring vaccine, and close the roads', { g: -5, lg: 60 }], b: ['We have nothing to spend', { popAll: -2 }], grave: true },
  1839: { title: 'A contract in Hamburg', text: 'The Company signs an agreement: the Hudson’s Bay Company will supply Alaska with grain. With one signature, the fields at Ross have lost their purpose.',
    a: ['Read it twice', {}] },
  1840: { title: 'Voznesenskii’s collection', text: 'A young man from the Academy in St. Petersburg asks for baskets, feather belts and dance regalia. What he gathers will still be in St. Petersburg two hundred years from now.',
    a: ['Help him label it all', { lg: 90, g: -1 }], b: ['Some things are not for collecting', { t: { kash: 2 }, lg: 50 }] },
  1841: { title: 'The last year', text: 'John Sutter agrees to buy Ross for $30,000: the buildings, the cattle, the cannon. The land is not in the bargain. The Company never owned it. This is your final year.',
    a: ['Finish well', {}] }
};

/* ----------------------------------------------------------------- almanac */
D.ALMANAC = [
  ['How to play', [
    'You have thirty years, 1812 to 1841. Each turn is one year. The people with the most <b>Legacy</b> at the end is the one the coast remembers.',
    '<b>Claim places.</b> Walk a unit onto a village or open ground. The next year, make an accord with the village, or found a settlement.',
    '<b>Grow.</b> Tap food and forest inside your colored border to add population. When the bar fills, the settlement grows and you choose a gift.',
    '<b>Learn.</b> Goods buy knowledge, and knowledge opens new work, units and roads. It costs more as you spread, so do not wait too long.',
    '<b>Mind the otters.</b> Each hunt pays at once and takes one animal. Leave some and the raft recovers. Take the last and it is gone for good.',
    '<b>Keep the peace, or don’t.</b> Envoys open trade roads that pay both sides every year. War is possible. It costs Legacy, and conquered places count for half.'
  ]],
  ['Metini', ['Metini is the Kashaya name for the place where the fort was built. The village stood on the same bluff and was used long before 1812 and long after 1841. On this map it sits a little uphill, so that both can fit.',
    'Kashaya families moved with the food: the shore in summer for abalone, mussels and seaweed, and the sheltered ridge-top villages in winter with their stored acorns.',
    'The Kashia Band of Pomo Indians is still here. In 2015 they regained nearly seven hundred acres of their coast. Their chairman has said plainly that the Kashia never sold the land under the fort.']],
  ['The Undersea People', ['The Kashaya told of ships that seemed to rise out of the water as they came over the horizon, and called the newcomers the Undersea People.',
    'Those accounts were handed down in families. Lukaria was a child when the Russians came; her grandson Herman James told her stories to the linguist Robert Oswalt in the 1950s. They are as much a source for this history as the Company’s ledgers.']],
  ['The Company', ['The Russian-American Company was a chartered monopoly, like the Hudson’s Bay or East India companies. It ran Alaska as a business and could not feed it.',
    'Ross was meant to supply wheat to Sitka, otter pelts to China, and a doorway to trade with California. The otter ran low, the wheat rusted in the fog, and the doorway was the part that worked.']],
  ['The hunters', ['About eighty Alaska Native men came with Kuskov’s party in 1812, against twenty-five Russians. Russians called them all “Aleuts”; most were Alutiiq from Kodiak.',
    'They were not free partners. The Company required their labor, and families at home went hungry while the hunters were gone. In this game the Artel acts for itself. That is the largest liberty the game takes, and it is taken on purpose.']],
  ['Families at Ross', ['Ross was one of the most mixed places in North America. The 1820 census lists Russians, Alaska Natives, Creoles, Kashaya, Coast Miwok and others, many in the same households.',
    'Malikhnak Matvei of Kodiak, who leads the Artel here, was a real man of the settlement. He married Kytypaliva, from Bodega Bay, and they had a daughter.']],
  ['Alta California', ['Spain, and after 1821 Mexico, claimed this coast but had few soldiers north of San Francisco Bay. Officially Ross was an intrusion. In practice the missions and presidios needed its tools and cloth.',
    'Mission San Rafael was founded in 1817 and Sonoma in 1823, partly to hold a line against Ross. The game starts San Rafael five years early.']],
  ['Sea otters', ['Otter fur is the densest of any animal, and in Canton it was worth a fortune. Russian, American, British and Spanish ships had been hunting the California coast for decades before Ross was finished.',
    'By the time the fort was sold there was little left to hunt here. A small colony survived off Big Sur, and today’s California otters descend from it. There are still none settled at Fort Ross.']],
  ['Was there a war?', ['No. In thirty years nobody attacked the fort. There was coercion, theft, flight and killing around its edges, but no siege and no battle.',
    'So the game lets you fight and does not reward it much. If you win by trade roads and accords, you have done roughly what the real neighbors did on their better days.']],
  ['1838', ['The smallpox epidemic of 1837–39 spread from the coast through Sonoma, Napa and beyond. The number of dead is not known. Whole villages ended. In this game it is a card with two buttons, and no card is adequate to it.']],
  ['After 1841', ['John Sutter bought the buildings and herds on credit and stripped them for his fort on the Sacramento. Gold was found at his mill seven years later.',
    'Ranchers followed, then a lumber port, and in 1906 a state park. The Rotchev House is the one original building still standing. You can also walk up to the orchard.']],
  ['Sources', ['Fort Ross Conservancy: chronology, shipbuilding, Alaska Natives at Ross, the 1817 Metini protocol, Kashaya history by Otis Parrish, place names by Vana Lawson. California State Parks. Lightfoot and Gonzalez, <i>Metini Village</i> (2018). Oswalt, <i>Kashaya Texts</i> (1964).',
    'Village names are simplified spellings, and the map is squeezed. If you know better, the game’s data file is easy to correct.']]
];

D.RANKS = [[0, 'A name in a ledger'], [2200, 'A well-kept landing'], [3600, 'Good neighbors'], [5000, 'Keepers of the coast'], [6500, 'Remembered for two hundred years']];

if (typeof module !== 'undefined') module.exports = D;
root.FRData = D;
})(typeof window !== 'undefined' ? window : globalThis);
