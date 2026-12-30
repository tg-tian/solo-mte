export function errorMessage(error: any, fallback: string): string {
  const data = error?.response?.data;
  if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) return data;
  for (const value of [data?.message, data?.Message, data?.error, error?.message]) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return fallback;
}
