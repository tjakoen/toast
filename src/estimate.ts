// The bundled Estimate It deck, until MILL content packs land in M2. Each question has one
// numeric answer and a unit label for the reveal. A game never repeats a question because the
// maximum round count equals the deck length.

export interface EstimateQuestion {
  id: string;
  text: string;
  answer: number;
  unit: string;
}

export const ESTIMATE_QUESTIONS: readonly EstimateQuestion[] = [
  { id: 'bones', text: 'How many bones are in the adult human body?', answer: 206, unit: 'bones' },
  { id: 'piano-keys', text: 'How many keys are on a standard piano?', answer: 88, unit: 'keys' },
  { id: 'africa-countries', text: 'How many countries are in Africa?', answer: 54, unit: 'countries' },
  { id: 'gallon-ounces', text: 'How many ounces are in a US gallon?', answer: 128, unit: 'ounces' },
  { id: 'mile-feet', text: 'How many feet are in a mile?', answer: 5280, unit: 'feet' },
  { id: 'elements', text: 'How many elements are in the periodic table?', answer: 118, unit: 'elements' },
  { id: 'adult-teeth', text: 'How many teeth does an adult human have?', answer: 32, unit: 'teeth' },
  { id: 'chessboard', text: 'How many squares are on a chessboard?', answer: 64, unit: 'squares' },
  { id: 'week-minutes', text: 'How many minutes are in a week?', answer: 10080, unit: 'minutes' },
  { id: 'burj-floors', text: 'How many floors does the Burj Khalifa have?', answer: 163, unit: 'floors' },
  { id: 'foot-bones', text: 'How many bones are in one human foot?', answer: 26, unit: 'bones' },
  { id: 'mars-moons', text: 'How many moons does Mars have?', answer: 2, unit: 'moons' },
];
