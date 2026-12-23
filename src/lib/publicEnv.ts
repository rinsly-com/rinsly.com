/** `NEXT_PUBLIC_*` string, or '' when unset or blank. Pass the direct `process.env` read so Next can inline it. */
export function publicString(value: string | undefined): string {
  return typeof value === 'string' && value.trim() !== '' ? value : ''
}
