const KOLKATA_TZ = 'Asia/Kolkata';

export function getKolkataParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour,
    minute: parts.minute,
    second: parts.second,
    dateString: `${parts.year}-${parts.month}-${parts.day}`,
    timeString: `${hour}:${parts.minute}`
  };
}

export function getNowInKolkata() {
  const now = new Date();
  const parts = getKolkataParts(now);
  return {
    dateString: parts.dateString,
    timeString: parts.timeString,
    isoTimestamp: now.toISOString(),
    timezone: KOLKATA_TZ
  };
}

export function parseKolkataDateTime(dateString, timeString) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD');
  }
  if (!/^\d{2}:\d{2}$/.test(timeString)) {
    throw new Error('Invalid time format. Expected HH:mm');
  }
  const parsed = new Date(`${dateString}T${timeString}:00+05:30`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid Kolkata date/time');
  }
  return parsed;
}
