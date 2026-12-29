export const SEMESTERS_BY_YEAR = {
  'First Year': ['Sem 1', 'Sem 2'],
  'Second Year': ['Sem 3', 'Sem 4'],
  'Third Year': ['Sem 5', 'Sem 6'],
  'Fourth Year': ['Sem 7', 'Sem 8'],
  '1st Year': ['Sem 1', 'Sem 2'],
  '2nd Year': ['Sem 3', 'Sem 4'],
  '3rd Year': ['Sem 5', 'Sem 6'],
  '4th Year': ['Sem 7', 'Sem 8'],
  '1': ['Sem 1', 'Sem 2'],
  '2': ['Sem 3', 'Sem 4'],
  '3': ['Sem 5', 'Sem 6'],
  '4': ['Sem 7', 'Sem 8']
};

export const getSemestersForYear = (yr) => {
  if (!yr) return [];
  const trimmed = String(yr).trim();
  if (SEMESTERS_BY_YEAR[trimmed]) return SEMESTERS_BY_YEAR[trimmed];
  const lower = trimmed.toLowerCase();
  if (lower.includes('first') || lower.includes('1')) return ['Sem 1', 'Sem 2'];
  if (lower.includes('second') || lower.includes('2')) return ['Sem 3', 'Sem 4'];
  if (lower.includes('third') || lower.includes('3')) return ['Sem 5', 'Sem 6'];
  if (lower.includes('fourth') || lower.includes('4')) return ['Sem 7', 'Sem 8'];
  return [];
};
