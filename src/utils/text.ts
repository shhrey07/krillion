// Shared text helpers used by the smart engine.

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

// QWERTY rows, left-to-right, used to detect keyboard mashing ("asdf", "qwer").
const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

// Real words that just happen to sit on adjacent keys and would otherwise be
// misread as mashing (e.g. "were", "pop").
const KEYBOARD_RUN_WORDS = new Set(['were', 'pop', 'poi', 'ewe', 'ewer', 'ere']);

// Pure filler / placeholder / mash tokens that are never a genuine trivia
// answer. Kept deliberately small and unambiguous.
const FILLER_ANSWERS = new Set([
  'asdf', 'asdfg', 'asdfgh', 'asdfghjkl', 'qwerty', 'qwertyuiop', 'zxcv', 'zxcvbn',
  'hjkl', 'sdfgh', 'lkjh', 'blah', 'blahblah', 'blabla', 'lorem', 'ipsum', 'lorem ipsum',
  'idk', 'lol', 'lmao', 'rofl', 'hmm', 'hmmm', 'hmmmm', 'meh', 'xyz', 'nvm', 'tbd',
]);

// Longest run of horizontally-adjacent keys within a single QWERTY row.
function longestKeyboardRun(letters: string): number {
  let best = 0;
  for (const row of KEYBOARD_ROWS) {
    let run = 0;
    for (let i = 1; i < letters.length; i++) {
      const prev = row.indexOf(letters[i - 1]);
      const curr = row.indexOf(letters[i]);
      if (prev !== -1 && curr !== -1 && Math.abs(prev - curr) === 1) run++;
      else run = 0;
      if (run > best) best = run;
    }
  }
  return best;
}

// Cheap heuristic to reject obvious keyboard-mash / nonsense without any AI.
// Tuned to almost never reject real, even highly obscure, answers.
export function looksLikeGibberish(value: string): boolean {
  const norm = normalizeAnswerKey(value);
  if (!norm) return true;

  const squashed = norm.replace(/\s/g, '');
  if (squashed.length < 2) return true;

  const words = norm.split(' ');
  if (words.length > 6) return true;
  if (!/[a-z]/.test(norm)) return true;
  if (FILLER_ANSWERS.has(norm) || FILLER_ANSWERS.has(squashed)) return true;

  if (/(.)\1{2,}/.test(squashed)) return true; // 3+ identical letters in a row ("aaaa")
  if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(squashed)) return true; // 5+ consonants in a row
  if (/^(.{3,4})\1+$/.test(squashed)) return true; // stuttered block ("sdfsdf", "abcabc")

  const letters = squashed.replace(/[^a-z]/g, '');
  if (letters.length > 3 && !/[aeiouy]/.test(letters)) return true; // no vowels at all

  // A whole token that is just a run across adjacent keys ("asdf", "qwerty", "hjkl").
  if (
    letters.length >= 3 &&
    longestKeyboardRun(letters) >= letters.length - 1 &&
    !KEYBOARD_RUN_WORDS.has(letters)
  ) {
    return true;
  }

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
