import type { DB, ReminderLog } from '../types'
import { uid } from './format'
import { residentById, type Reminder } from './selectors'

/**
 * Builds the (simulated) outbound message for a reminder.
 * In production this would call Twilio (SMS) / SendGrid or Postmark (email)
 * from a scheduled backend job; the prototype only records it in the log.
 */
export function buildOutbound(db: DB, r: Reminder, channel: 'sms' | 'email'): ReminderLog {
  const res = residentById(db, r.residentId)
  const toResponsible = r.kind === 'payment' || r.kind === 'appointment'
  const party = res?.responsibleParty
  const to =
    channel === 'sms'
      ? (toResponsible && party?.phone) || db.settings.adminPhone
      : (toResponsible && party?.email) || db.settings.adminEmail
  const prefix = r.kind === 'payment' ? 'AHA! payment reminder' : r.kind === 'appointment' ? 'AHA! appointment reminder' : 'AHA! reminder'
  return {
    id: uid('rl'), channel, to, sentAt: new Date().toISOString(), refType: r.kind, refId: r.refId,
    message: `${prefix}: ${r.title}. ${r.detail}.`,
  }
}
