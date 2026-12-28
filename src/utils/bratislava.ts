const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Bratislava',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function bratislavaParts(date: Date): { date: string; time: string } {
  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => {
    const part = parts.find((item) => item.type === type);
    if (!part) throw new Error('Could not determine the Bratislava time.');
    return part.value;
  };
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

export function bratislavaInstant(date: string, time: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const localMillis = Date.UTC(year, month - 1, day, hour, minute);
  const matches = [60, 120].map((offset) => new Date(localMillis - offset * 60000))
    .filter((candidate) => {
      const local = bratislavaParts(candidate);
      return local.date === date && local.time === time;
    });
  if (matches.length !== 1) {
    throw new Error('This time is unavailable or ambiguous due to the daylight saving change. Choose another time.');
  }
  return matches[0];
}

export function nextDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}
