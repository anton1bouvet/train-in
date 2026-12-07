// Fixed UI locale: the interface is English, so dates must not follow the
// browser's locale (that produced mixed-language UI and ambiguous day/month
// order depending on the machine). en-GB keeps day-before-month order.
export const UI_LOCALE = "en-GB";

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString(UI_LOCALE);
}
