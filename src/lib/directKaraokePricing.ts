export const directKaraokeRates = {1: 1500, 2: 2300} as const;
export function directKaraokeHours(value: number): value is keyof typeof directKaraokeRates {
  return value === 1 || value === 2;
}

export const directKaraokeLastEnd = '23:00';
