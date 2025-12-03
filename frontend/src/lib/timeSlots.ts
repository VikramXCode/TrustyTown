const IST_TIME_ZONE = 'Asia/Kolkata';
const IST_OFFSET_MINUTES = 330;
const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;

export const HOURS = Array.from({ length: 12 }, (_, idx) => (idx + 1).toString());
export const MINUTE_SEGMENTS = [0, 15, 30, 45] as const;
export const MERIDIEMS = ['AM', 'PM'] as const;

type ISTComponents = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

type Meridiem = typeof MERIDIEMS[number];

export const getISTComponents = (date: Date): ISTComponents => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date).reduce<Record<string, number>>((acc, part) => {
    if (part.type !== 'literal') {
      acc[part.type] = Number(part.value);
    }
    return acc;
  }, {});

  return {
    year: parts.year ?? 0,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
};

export const createISTDateTime = (date: Date, hour24: number, minute: number) => {
  const components = getISTComponents(date);
  const utcMs = Date.UTC(components.year, components.month - 1, components.day, hour24, minute, 0, 0);
  return new Date(utcMs - IST_OFFSET_MS);
};

export const floorToISTDay = (date: Date) => {
  const components = getISTComponents(date);
  const utcMs = Date.UTC(components.year, components.month - 1, components.day, 0, 0, 0, 0);
  return new Date(utcMs - IST_OFFSET_MS);
};

export const roundToNextQuarterIST = (date: Date) => {
  const quarterMs = 15 * 60 * 1000;
  const time = date.getTime();
  const remainder = time % quarterMs;
  if (remainder === 0) {
    return new Date(time);
  }
  return new Date(time + (quarterMs - remainder));
};

export const isDateBeforeTodayIST = (date: Date) => {
  const todayStart = floorToISTDay(new Date());
  const candidateStart = floorToISTDay(date);
  return candidateStart.getTime() < todayStart.getTime();
};

export const formatISTTime = (date: Date) => new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
}).format(date);

export const splitISTDateTime = (input: Date) => {
  const components = getISTComponents(input);
  const baseDate = new Date(Date.UTC(components.year, components.month - 1, components.day, 0, 0, 0, 0) - IST_OFFSET_MS);
  let hour = components.hour;
  let meridiem: Meridiem = 'AM';
  if (hour >= 12) {
    meridiem = 'PM';
  }
  hour = hour % 12;
  if (hour === 0) {
    hour = 12;
  }

  return {
    date: baseDate,
    hour: hour.toString(),
    minute: components.minute,
    meridiem,
  };
};

export const ensureFutureISTQuarter = (date: Date) => {
  const rounded = roundToNextQuarterIST(date);
  if (rounded <= new Date()) {
    return roundToNextQuarterIST(new Date(Date.now() + 60 * 1000));
  }
  return rounded;
};

export type ISTSlotSelection = {
  date: Date | undefined;
  hour: string | undefined;
  minute: number | undefined;
  meridiem: Meridiem | undefined;
};
