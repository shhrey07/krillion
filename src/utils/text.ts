// Shared text helpers used by both the AI service and the offline local brain.

// Normalize an answer for comparison: case, accents, punctuation, leading articles.
export function normalizeAnswerKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(a|an|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Small, fast, deterministic string hash (FNV-1a). Used for stable pseudo-rarity.
export function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Cheap heuristic to reject obvious keyboard-mash without any AI.
export function looksLikeGibberish(value: string): boolean {
  const norm = normalizeAnswerKey(value);
  if (!norm) return true;
  if (norm.replace(/\s/g, '').length < 2) return true;

  const words = norm.split(' ');
  if (words.length > 6) return true;
  if (!/[a-z]/.test(norm)) return true;

  const squashed = norm.replace(/\s/g, '');
  if (/(.)\1{3,}/.test(squashed)) return true; // e.g. "aaaa"
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(squashed)) return true; // 5+ consonants in a row

  const letters = squashed.replace(/[^a-z]/g, '');
  if (letters.length > 3 && !/[aeiouy]/.test(letters)) return true; // no vowels at all

  return false;
}

// A modest set of "everyone blurts this out" answers so the offline judge can
// correctly rate the most obvious picks as plankton.
export const COMMON_ANSWERS = new Set<string>([
  // colors
  'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'black', 'white', 'brown', 'grey', 'gray',
  // food & drink
  'apple', 'banana', 'orange', 'grapes', 'pizza', 'pasta', 'bread', 'cheese', 'milk', 'coffee', 'tea',
  'water', 'cake', 'chocolate', 'burger', 'fries', 'rice', 'egg', 'eggs', 'soup', 'salad', 'sugar',
  'cookie', 'ice cream', 'chicken', 'beef', 'potato', 'tomato', 'carrot', 'onion',
  // animals
  'dog', 'cat', 'lion', 'tiger', 'elephant', 'horse', 'cow', 'pig', 'bird', 'fish', 'shark', 'whale',
  'snake', 'rabbit', 'mouse', 'bear', 'monkey', 'wolf', 'dolphin', 'penguin', 'frog', 'spider',
  // everyday objects
  'car', 'book', 'phone', 'chair', 'table', 'house', 'tree', 'flower', 'sun', 'moon', 'star', 'ball',
  'wheel', 'cup', 'spoon', 'fork', 'knife', 'shoe', 'hat', 'door', 'window', 'key', 'clock', 'pen',
  'pencil', 'bag', 'bed', 'mirror', 'light', 'computer', 'money', 'heart', 'hand', 'eye',
  // nature & misc
  'music', 'school', 'teacher', 'rain', 'snow', 'fire', 'wind', 'cloud', 'ocean', 'river', 'mountain',
  'football', 'basketball', 'soccer', 'tennis', 'guitar', 'piano', 'drum', 'doctor', 'police',
  'hammer', 'pillow', 'blanket', 'towel', 'soap', 'salt', 'pepper', 'honey', 'butter', 'jelly',
]);
