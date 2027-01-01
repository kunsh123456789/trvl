const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Dates stay plain YYYY-MM-DD text, so no time zone can shift them. */
export function niceDate(date: string | null): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date ?? "");
  const month = m && MONTHS[Number(m[2]) - 1];
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : "No date";
}
/** Today where the person is, as YYYY-MM-DD. */
export function today(now = new Date()): string { return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; }
/** Whether someone born on this day has had that many birthdays. */
export function isAtLeast(years: number, born: string, now = today()): boolean {
  return /^\d{4}-\d\d-\d\d$/.test(born) && born > "1900" && `${Number(born.slice(0, 4)) + years}${born.slice(4)}` <= now;
}
