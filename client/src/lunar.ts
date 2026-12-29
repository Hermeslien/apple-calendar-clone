// Lunar date, solar terms (節氣), and Taiwan festivals for a Gregorian
// date. The lunar month/day come from a built-in table (1900–2100), NOT
// from the platform's Intl Chinese calendar: on some devices that
// conversion returns nothing usable, which would silently blank every lunar
// label, festival chip, and holiday color. Solar terms come from the
// sun's apparent ecliptic longitude crossing each 15° mark, and festivals
// from fixed Gregorian / lunar dates.

export interface DayInfo {
  /** e.g. 冬月, 正月, 閏六月 */
  lunarMonth: string;
  /** 1–30 */
  lunarDay: number;
  /** e.g. 初一, 十五, 廿一, 三十 */
  lunarDayName: string;
  /** e.g. 冬月廿一 */
  lunarFull: string;
  /** Solar term falling on this date, e.g. 冬至 */
  term: string | null;
  /** Festival on this date, full name, e.g. 中秋節 */
  festival: string | null;
  /** Label under the date in a calendar cell: the lunar day, or the
   *  lunar month name on 初一 (Apple Calendar's lunar-calendar style).
   *  Festivals and solar terms are shown separately as chips. */
  cellLabel: string;
  /** True on lunar 初一, when cellLabel is the month name (red underline). */
  isLunarMonthStart: boolean;
  /** Festival / solar-term names for chips (first festival, plus the term). */
  specials: string[];
  /** Taiwan national holiday (國定假日), shown in red in the grid. */
  isHoliday: boolean;
}

const LUNAR_DIGITS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

export function lunarDayName(day: number): string {
  if (day <= 10) return `初${LUNAR_DIGITS[day] ?? ""}`;
  if (day < 20) return `十${LUNAR_DIGITS[day - 10] ?? ""}`;
  if (day === 20) return "二十";
  if (day < 30) return `廿${LUNAR_DIGITS[day - 20] ?? ""}`;
  return "三十";
}

const LUNAR_MONTH_NAMES = [
  "正月", "二月", "三月", "四月", "五月", "六月",
  "七月", "八月", "九月", "十月", "冬月", "臘月",
];

// One entry per lunar year, 1900–2100, counted from 1900-01-31
// (lunar 1900 正月初一). Bits 0–12 give each month's length in sequence
// (1 = 30 days, 0 = 29); the value above bit 13 is the leap month's
// number (1–12), or 0 when the year has no leap month — the leap month
// follows the month of the same number. Derived from the platform
// Chinese calendar and verified day-by-day against it for all of
// 1900–2100, then frozen here so every device computes identically.
const LUNAR_YEARS = [
  0x116d2, 0x752, 0xea5, 0xb64a, 0x64b, 0xa9b, 0x9556, 0x56a, 0xb59, 0x5752,
  0x752, 0xdb25, 0xb25, 0xa4b, 0xb4ab, 0x2ad, 0x56b, 0x6b69, 0xda9, 0xfd92,
  0xe92, 0xd25, 0xda4d, 0xa56, 0x2b6, 0x95b5, 0x6d4, 0xea9, 0x5e92, 0xe92,
  0xcd26, 0x52b, 0xa57, 0xb2b6, 0xb5a, 0x6d4, 0x6ec9, 0x749, 0xf693, 0xa93,
  0x52b, 0xca5b, 0xaad, 0x56a, 0x9b55, 0xba4, 0xb49, 0x5a93, 0xa95, 0xf52d,
  0x536, 0xaad, 0xb5aa, 0xdb2, 0xda4, 0x7d49, 0xd4a, 0x10a95, 0xa97, 0x556,
  0xcab5, 0xad5, 0x6d2, 0x8ea5, 0xea5, 0x64a, 0x6c97, 0xa9b, 0xf55a, 0x56a,
  0xb69, 0xb752, 0xb52, 0xb25, 0x964b, 0xa4b, 0x114ab, 0x2ad, 0x56d, 0xcb69,
  0xda9, 0xd92, 0x9d25, 0xd25, 0x15a4d, 0xa56, 0x2b6, 0xe5b5, 0x6d5, 0xea9,
  0xbe92, 0xe92, 0xd26, 0x6a56, 0xa57, 0x114d6, 0x35a, 0x6d5, 0xaec9, 0x749,
  0x693, 0x952b, 0x52b, 0xa5b, 0x555a, 0x56a, 0xfb55, 0xba4, 0xb49, 0xba93,
  0xa95, 0x52d, 0x8a6d, 0xab5, 0x135aa, 0x5d2, 0xda5, 0xdd4a, 0xe4a, 0xc95,
  0x952e, 0x556, 0xab5, 0x55b2, 0x6d2, 0xcea5, 0xf25, 0x64a, 0xac97, 0x4ab,
  0x55b, 0x6ad6, 0xb69, 0x17752, 0xb52, 0xb25, 0xda4b, 0xa4b, 0x4ab, 0xa55b,
  0x5ad, 0xb6a, 0x5b52, 0xd92, 0xfd25, 0xd25, 0xa55, 0xb4ad, 0x4b6, 0x5b5,
  0x6daa, 0xec9, 0x11e92, 0xe92, 0xd26, 0xca56, 0xa57, 0x4d6, 0x86d5, 0x755,
  0x749, 0x6e93, 0x693, 0xf52b, 0x52b, 0xa5b, 0xb55a, 0x56a, 0xb65, 0x974a,
  0xb49, 0x11a95, 0xa95, 0x52d, 0xcaad, 0xab5, 0x5aa, 0x8ba5, 0xda5, 0xd4a,
  0x7c95, 0xc96, 0xf94e, 0x556, 0xab5, 0xb5b2, 0x6d2, 0xea5, 0x8e4a, 0x68b,
  0x10c97, 0x4ab, 0x55b, 0xcad6, 0xb6a, 0x752, 0x9725, 0xb45, 0xa8b, 0x549b,
  0x4ab,
];

function lunarParts(date: Date): { month: string; day: number } | null {
  // Whole days since lunar 1900 正月初一 (1900-01-31), via UTC so the
  // viewer's timezone and DST never shift the count.
  let offset = Math.round(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(1900, 0, 31)) /
      86_400_000,
  );
  if (offset < 0) return null;
  let yearIndex = 0;
  for (;;) {
    const entry = LUNAR_YEARS[yearIndex];
    if (entry === undefined) return null;
    const monthCount = entry >> 13 ? 13 : 12;
    let yearLength = 0;
    for (let i = 0; i < monthCount; i++) {
      yearLength += (entry >> i) & 1 ? 30 : 29;
    }
    if (offset < yearLength) break;
    offset -= yearLength;
    yearIndex++;
  }
  const entry = LUNAR_YEARS[yearIndex];
  if (entry === undefined) return null;
  const leapMonth = entry >> 13;
  let sequence = 0;
  for (;;) {
    const monthLength = (entry >> sequence) & 1 ? 30 : 29;
    if (offset < monthLength) break;
    offset -= monthLength;
    sequence++;
  }
  // Sequence position → month: the leap month sits right after the
  // month it repeats.
  let monthIndex: number;
  let isLeap = false;
  if (leapMonth === 0 || sequence < leapMonth) {
    monthIndex = sequence;
  } else if (sequence === leapMonth) {
    monthIndex = leapMonth - 1;
    isLeap = true;
  } else {
    monthIndex = sequence - 1;
  }
  const monthName = LUNAR_MONTH_NAMES[monthIndex];
  if (!monthName) return null;
  return { month: isLeap ? `閏${monthName}` : monthName, day: offset + 1 };
}

/* ---------- Solar terms ---------- */

// [name, apparent ecliptic longitude of the sun in degrees]
const SOLAR_TERMS: [string, number][] = [
  ["小寒", 285], ["大寒", 300], ["立春", 315], ["雨水", 330],
  ["驚蟄", 345], ["春分", 0], ["清明", 15], ["穀雨", 30],
  ["立夏", 45], ["小滿", 60], ["芒種", 75], ["夏至", 90],
  ["小暑", 105], ["大暑", 120], ["立秋", 135], ["處暑", 150],
  ["白露", 165], ["秋分", 180], ["寒露", 195], ["霜降", 210],
  ["立冬", 225], ["小雪", 240], ["大雪", 255], ["冬至", 270],
];

// Apparent ecliptic longitude of the sun (Meeus, low-precision series;
// accurate to ~0.01°, a few minutes of time).
function sunLongitude(date: Date): number {
  const jd = date.getTime() / 86_400_000 + 2_440_587.5;
  const t = (jd - 2_451_545) / 36_525;
  const meanLon = (280.46646 + t * (36_000.76983 + 0.0003032 * t)) % 360;
  const meanAnomaly = 357.52911 + t * (35_999.05029 - 0.0001537 * t);
  const mRad = (meanAnomaly * Math.PI) / 180;
  const center =
    Math.sin(mRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mRad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mRad) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const apparent =
    meanLon + center - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180);
  return ((apparent % 360) + 360) % 360;
}

function solarTermOn(date: Date): string | null {
  const taipeiMidnight =
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - 8 * 3_600_000;
  const start = new Date(taipeiMidnight);
  const end = new Date(taipeiMidnight + 86_400_000);
  const from = sunLongitude(start);
  let to = sunLongitude(end);
  if (to < from) to += 360;
  for (const [name, longitude] of SOLAR_TERMS) {
    let mark = longitude;
    while (mark < from) mark += 360;
    if (mark >= from && mark < to) return name;
  }
  return null;
}

/* ---------- Festivals ---------- */

// Fixed Gregorian dates: "MM-DD" -> [full name, short cell label]
const GREGORIAN_FESTIVALS: Record<string, [string, string]> = {
  "01-01": ["元旦", "元旦"],
  "02-14": ["情人節", "情人節"],
  "02-28": ["和平紀念日", "和平紀念"],
  "03-08": ["婦女節", "婦女節"],
  "04-04": ["兒童節", "兒童節"],
  "05-01": ["勞動節", "勞動節"],
  "08-08": ["父親節", "父親節"],
  "09-28": ["教師節", "教師節"],
  "10-10": ["國慶日", "國慶日"],
  "10-25": ["光復節", "光復節"],
  "10-31": ["萬聖節", "萬聖節"],
  "12-25": ["行憲紀念日・聖誕節", "行憲紀念"],
};

// Fixed lunar dates: "月名-日" -> [full name, short cell label]
const LUNAR_FESTIVALS: Record<string, [string, string]> = {
  "正月-1": ["春節", "春節"],
  "正月-15": ["元宵節", "元宵節"],
  "二月-2": ["龍抬頭", "龍抬頭"],
  "五月-5": ["端午節", "端午節"],
  "七月-7": ["七夕", "七夕"],
  "七月-15": ["中元節", "中元節"],
  "八月-15": ["中秋節", "中秋節"],
  "九月-9": ["重陽節", "重陽節"],
  "臘月-8": ["臘八節", "臘八節"],
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function festivalOn(
  date: Date,
  lunar: { month: string; day: number } | null,
): [string, string] | null {
  const gregorian =
    GREGORIAN_FESTIVALS[`${pad(date.getMonth() + 1)}-${pad(date.getDate())}`];
  if (gregorian) return gregorian;
  // 母親節: second Sunday of May.
  if (date.getMonth() === 4 && date.getDay() === 0) {
    const day = date.getDate();
    if (day >= 8 && day <= 14) return ["母親節", "母親節"];
  }
  if (lunar) {
    const lunarFestival = LUNAR_FESTIVALS[`${lunar.month}-${lunar.day}`];
    if (lunarFestival) return lunarFestival;
    // 除夕: the day before 正月初一.
    const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const tomorrowLunar = lunarParts(tomorrow);
    if (tomorrowLunar?.month === "正月" && tomorrowLunar.day === 1) {
      return ["除夕", "除夕"];
    }
  }
  return null;
}

// Taiwan national holidays among the festivals above, plus 清明.
const HOLIDAY_FESTIVALS = new Set([
  "元旦", "和平紀念日", "兒童節", "勞動節", "國慶日", "光復節",
  "行憲紀念日", "春節", "除夕", "端午節", "中秋節",
]);

/* ---------- Combined lookup (cached per date) ---------- */

const cache = new Map<string, DayInfo | null>();

export function dayInfo(date: Date): DayInfo | null {
  const key = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const lunar = lunarParts(date);
  if (!lunar) {
    cache.set(key, null);
    return null;
  }
  const term = solarTermOn(date);
  const festival = festivalOn(date, lunar);
  const dayName = lunarDayName(lunar.day);
  const info: DayInfo = {
    lunarMonth: lunar.month,
    lunarDay: lunar.day,
    lunarDayName: dayName,
    lunarFull: `${lunar.month}${dayName}`,
    term,
    festival: festival?.[0] ?? null,
    cellLabel: lunar.day === 1 ? lunar.month : dayName,
    isLunarMonthStart: lunar.day === 1,
    specials: [
      ...(festival ? [festival[0].split("・")[0] ?? festival[0]] : []),
      ...(term ? [term] : []),
    ].filter((name, index, all) => all.indexOf(name) === index),
    isHoliday:
      term === "清明" ||
      (festival?.[0].split("・").some((name) => HOLIDAY_FESTIVALS.has(name)) ??
        false) ||
      // 春節假期: lunar 正月初二、初三.
      (lunar.month === "正月" && (lunar.day === 2 || lunar.day === 3)),
  };
  cache.set(key, info);
  return info;
}

/** e.g. 農曆冬月廿一, or 農曆八月十五・中秋節 when a festival/term lands. */
export function dayInfoLine(date: Date): string | null {
  const info = dayInfo(date);
  if (!info) return null;
  const special = [info.festival, info.term].filter(
    (name, index, all) => name && all.indexOf(name) === index,
  );
  return `農曆${info.lunarFull}${special.length > 0 ? `・${special.join("・")}` : ""}`;
}
