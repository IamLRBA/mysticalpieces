/** Lists such as sizes and colours are stored as JSON arrays; read them back safely. */
export function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  if (typeof value === 'string') {
    try {
      return toStringArray(JSON.parse(value))
    } catch {
      return []
    }
  }
  return []
}
