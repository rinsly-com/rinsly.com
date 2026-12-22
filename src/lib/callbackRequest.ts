import { stripControlChars } from './submissionLimits'

export const CALLBACK_WINDOWS = ['any', 'morning', 'afternoon'] as const
export type CallbackWindow = (typeof CALLBACK_WINDOWS)[number]

export type CallbackRequestInput = {
  requested: boolean
  phone: string
  window: CallbackWindow
}

const WINDOW_LABELS_NL: Record<CallbackWindow, string> = {
  any: 'geen voorkeur',
  morning: 'ochtend (09:00–12:00)',
  afternoon: 'middag (13:00–17:00)',
}

export function formatCallbackNote(input: CallbackRequestInput): string {
  if (!input.requested) return ''
  const parts = ['Terugbelverzoek: ja']
  const cleanPhone = stripControlChars(input.phone).trim()
  if (cleanPhone) {
    parts.push(`Telefoon: ${cleanPhone}`)
  }
  parts.push(`Voorkeur: ${WINDOW_LABELS_NL[input.window]}`)
  return parts.join(' | ')
}

export function appendCallbackNote(bericht: string, callbackNote: string): string {
  if (!callbackNote) return bericht
  const trimmed = bericht.trim()
  return trimmed ? `${trimmed}\n\n${callbackNote}` : callbackNote
}
