const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Dates stay plain YYYY-MM-DD text, so no time zone can shift them. */
export function niceDate(date: string | null): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date ?? "");
  const month = m && MONTHS[Number(m[2]) - 1];
  return m && month ? `${Number(m[3])} ${month} ${m[1]}` : "No date";
}
