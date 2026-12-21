// The bundled Trivia deck, until MILL content packs land in M2. Four options each, one correct
// index. Successive games start at a different point in the deck and no single game repeats a
// question because the maximum round count is lower than the deck length.

export interface TriviaQuestion {
  id: string;
  text: string;
  options: readonly [string, string, string, string];
  /** Index into options, 0 to 3. */
  answer: 0 | 1 | 2 | 3;
}

export const TRIVIA_QUESTIONS: readonly TriviaQuestion[] = [
  {
    id: 'idempotent', text: 'In programming, what does "idempotent" mean?',
    options: ['The same result if run twice', 'Faster on the second call', 'Cannot fail', 'Always returns null'], answer: 0,
  },
  {
    id: 'not-found', text: 'Which HTTP status code means "Not Found"?',
    options: ['200', '301', '404', '500'], answer: 2,
  },
  {
    id: 'dns', text: 'What does DNS translate?',
    options: ['Domain names to IP addresses', 'Passwords to hashes', 'Images to text', 'Ports to protocols'], answer: 0,
  },
  {
    id: 'rebase', text: 'In Git, what does rebase do?',
    options: ['Rewrites commits onto a new base', 'Deletes a branch', 'Merges without conflicts', 'Uploads tags'], answer: 0,
  },
  {
    id: 'fifo', text: 'Which data structure works first in, first out?',
    options: ['Queue', 'Stack', 'Tree', 'Hash map'], answer: 0,
  },
  {
    id: 'byte', text: 'How many bits are in a byte?',
    options: ['4', '8', '16', '32'], answer: 1,
  },
  {
    id: 'binary-search', text: 'What is the time complexity of binary search on a sorted array?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], answer: 1,
  },
  {
    id: 'relational', text: 'Which of these is a relational database?',
    options: ['PostgreSQL', 'Redis', 'S3', 'Kafka'], answer: 0,
  },
  {
    id: 'ci', text: 'What does CI stand for in software?',
    options: ['Continuous Integration', 'Code Inspection', 'Central Interface', 'Compiled Index'], answer: 0,
  },
  {
    id: 'red-planet', text: 'Which planet is known as the Red Planet?',
    options: ['Venus', 'Mars', 'Jupiter', 'Mercury'], answer: 1,
  },
  {
    id: 'ocean', text: 'What is the largest ocean on Earth?',
    options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], answer: 3,
  },
  {
    id: 'json', text: 'What does JSON stand for?',
    options: ['JavaScript Object Notation', 'Java Standard Output Network', 'Joint Serialized Object Name', 'JavaScript Online Node'], answer: 0,
  },
  {
    id: 'css-color', text: 'In CSS, which property changes the text color?',
    options: ['background', 'font-color', 'color', 'text-style'], answer: 2,
  },
  {
    id: 'load-balancer', text: 'What does a load balancer do?',
    options: ['Spreads traffic across servers', 'Encrypts passwords', 'Stores backups', 'Renders HTML'], answer: 0,
  },
  {
    id: 'continents', text: 'How many continents are there?',
    options: ['5', '6', '7', '8'], answer: 2,
  },
];
