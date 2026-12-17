// Latin-ish binomials and field notes, derived deterministically from a seed word.
import { rngFrom } from './rng.js';

const PREFIX = [
  'Auranti', 'Nocti', 'Cristat', 'Umbraf', 'Ferrug', 'Solene', 'Mellif',
  'Petros', 'Sylvan', 'Aquat', 'Ignifer', 'Glacia', 'Vesper', 'Astrag',
  'Lumin', 'Murmul', 'Fulmin', 'Corvin', 'Densic', 'Nival',
];

const SUFFIX = [
  'flora', 'dendron', 'phylla', 'carpa', 'stemon', 'brachia',
  'calyx', 'gramis', 'folia', 'radix', 'ctena', 'sperma',
];

const EPITHET = [
  'aurata', 'umbrosa', 'nocturna', 'gracilis', 'ferrea', 'vitrea',
  'pallida', 'serotina', 'minima', 'flammea', 'tacita', 'hyemalis',
  'vagans', 'speciosa', 'tenebris', 'marginata', 'serrata', 'lenis',
];

const HABITAT = [
  'chalk downland', 'mist hollows', 'basalt scree', 'floodplain willows',
  'glasshouse ruins', 'peat blackwater', 'limestone pavement', 'dune slack',
  'orchard understory', 'kerbside colonies', 'quarry lakes', 'hedgerow margins',
];

const BLOOM = [
  'the first frost', 'low tide of June', 'the amber month', 'after long rain',
  'midsummer eves', 'the lean weeks', 'harvest moon', 'before the swallows',
];

const RARITY_WORD = ['widespread', 'settled', 'uncommon', 'scarce', 'mythic'];

export function makeSpecimen(seed) {
  const r = rngFrom('spec:' + seed);
  const genus = r.pick(PREFIX) + r.pick(SUFFIX);
  let name = genus + ' ' + r.pick(EPITHET);
  if (r.chance(0.28)) name += ' var. ' + r.pick(EPITHET);
  const roll = r.next();
  const rarity = roll < 0.42 ? 1 : roll < 0.7 ? 2 : roll < 0.87 ? 3 : roll < 0.96 ? 4 : 5;
  return {
    seed,
    name,
    rarity,
    rarityWord: RARITY_WORD[rarity - 1],
    habitat: r.pick(HABITAT),
    bloom: r.pick(BLOOM),
  };
}
