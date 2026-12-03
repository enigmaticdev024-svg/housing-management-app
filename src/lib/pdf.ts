import type { jsPDF } from 'jspdf'
import type { DB, MoveOut, Payment, Signature } from '../types'
import { fmtDate, fmtDateTime, fullName, money } from './format'
import { balanceFor, bedLabel, residentById } from './selectors'
import { PAYMENT_METHODS } from './labels'

const M = 54 // margin (pt)
const TEAL: [number, number, number] = [15, 118, 110]

function header(doc: jsPDF, db: DB, title: string, subtitle?: string) {
  const loc = db.locations.find((l) => l.id === db.settings.activeLocationId)
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(...TEAL)
  doc.roundedRect(M, M - 6, 30, 30, 5, 5, 'F')
  doc.setTextColor(255)
  doc.setFont('helvetica', 'bold').setFontSize(12)
  doc.text('A!', M + 15, M + 13, { align: 'center' })
  doc.setTextColor(30)
  doc.setFontSize(11).text(db.settings.orgName, M + 40, M + 4)
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(100)
  doc.text(`${loc?.name ?? ''} · ${loc?.address ?? ''} · ${loc?.phone ?? ''}`, M + 40, M + 17)
  doc.setDrawColor(220).line(M, M + 34, w - M, M + 34)
  doc.setTextColor(20).setFont('helvetica', 'bold').setFontSize(16).text(title, M, M + 62)
  if (subtitle) doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(90).text(subtitle, M, M + 78)
  return M + (subtitle ? 100 : 86)
}

function footer(doc: jsPDF, text: string) {
  const pages = doc.getNumberOfPages()
  const w = doc.internal.pageSize.getWidth()
  const h = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(130)
    doc.text(text, M, h - 30)
    doc.text(`Page ${i} of ${pages}`, w - M, h - 30, { align: 'right' })
  }
}

/** Write wrapped paragraphs, adding pages as needed. Returns new y. */
function paragraphs(doc: jsPDF, text: string, y: number, size = 10.5) {
  const w = doc.internal.pageSize.getWidth() - M * 2
  const h = doc.internal.pageSize.getHeight()
  doc.setFont('helvetica', 'normal').setFontSize(size).setTextColor(35)
  const lh = size * 1.45
  for (const para of text.split('\n')) {
    const lines = doc.splitTextToSize(para || ' ', w) as string[]
    for (const line of lines) {
      if (y > h - 80) { doc.addPage(); y = M + 10 }
      doc.text(line, M, y)
      y += lh
    }
    y += 4
  }
  return y
}

export async function signedRulesPdf(db: DB, sig: Signature) {
  const { jsPDF } = await import('jspdf')
  const rules = db.houseRules.find((r) => r.id === sig.rulesVersionId)!
  const res = residentById(db, sig.residentId)
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  let y = header(doc, db, rules.title, `Version ${rules.version} · Effective ${fmtDate(rules.effectiveDate)}`)
  y = paragraphs(doc, rules.body, y)

  const h = doc.internal.pageSize.getHeight()
  if (y > h - 200) { doc.addPage(); y = M + 10 }
  y += 10
  doc.setDrawColor(200).setFillColor(248, 250, 252).roundedRect(M, y, doc.internal.pageSize.getWidth() - M * 2, 150, 6, 6, 'FD')
  y += 22
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(20).text('Acknowledgement & electronic signature', M + 14, y)
  y += 16
  doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(60)
  const ack = doc.splitTextToSize(`I, ${sig.signerName}, acknowledge that I have read, understand and agree to follow the house rules above${sig.signerRole !== 'resident' ? ` on behalf of ${fullName(res)}` : ''}.`, doc.internal.pageSize.getWidth() - M * 2 - 28)
  doc.text(ack, M + 14, y)
  y += ack.length * 12 + 6
  const img = doc.getImageProperties(sig.signatureDataUrl)
  const sh = 60, sw = Math.min(216, (img.width / img.height) * sh)
  doc.addImage(sig.signatureDataUrl, 'PNG', M + 14, y, sw, sw < 216 ? sh : (216 / img.width) * img.height)
  doc.setDrawColor(150).line(M + 14, y + 62, M + 230, y + 62)
  const col = M + 260
  doc.setFontSize(9).setTextColor(90)
  const kv = (k: string, v: string, dy: number) => { doc.setFont('helvetica', 'bold').text(k, col, y + dy); doc.setFont('helvetica', 'normal').text(v, col + 80, y + dy) }
  kv('Signed by:', sig.signerName, 10)
  kv('Role:', sig.signerRole[0].toUpperCase() + sig.signerRole.slice(1), 24)
  kv('Resident:', fullName(res), 38)
  kv('Date signed:', fmtDateTime(sig.signedAt), 52)
  if (sig.witness) kv('Witness:', sig.witness, 66)
  doc.setFontSize(8).setTextColor(120).text('Signature', M + 14, y + 74)

  footer(doc, `Electronically signed · Document ID ${sig.id} · Generated ${fmtDateTime(new Date())}`)
  doc.save(`House-Rules-Signed-${fullName(res).replace(/\s+/g, '-')}-${sig.signedAt.slice(0, 10)}.pdf`)
}

function table(doc: jsPDF, rows: [string, string][], y: number) {
  const w = doc.internal.pageSize.getWidth()
  doc.setFontSize(10)
  rows.forEach(([k, v], i) => {
    if (i % 2 === 0) { doc.setFillColor(248, 250, 252); doc.rect(M, y - 12, w - M * 2, 20, 'F') }
    doc.setFont('helvetica', 'bold').setTextColor(80).text(k, M + 10, y + 2)
    doc.setFont('helvetica', 'normal').setTextColor(25).text(v || '—', M + 170, y + 2)
    y += 20
  })
  return y
}

export async function receiptPdf(db: DB, p: Payment) {
  const { jsPDF } = await import('jspdf')
  const res = residentById(db, p.residentId)
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  let y = header(doc, db, 'Payment Receipt', `Receipt ${p.receiptNo} · ${fmtDate(p.date)}`)
  y = table(doc, [
    ['Resident', fullName(res)],
    ['Bed', bedLabel(db, res?.bedId)],
    ['Received from', p.payerName],
    ['Funding source', p.fundingSource],
    ['Payment method', PAYMENT_METHODS[p.method] + (p.online ? ' (online)' : '')],
    ['Reference', p.reference],
    ['Notes', p.notes],
  ], y + 6)
  y += 14
  const w = doc.internal.pageSize.getWidth()
  doc.setFillColor(...TEAL).roundedRect(M, y, w - M * 2, 46, 6, 6, 'F')
  doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(12).text('Amount paid', M + 16, y + 28)
  doc.setFontSize(18).text(money(p.amount), w - M - 16, y + 30, { align: 'right' })
  y += 70
  doc.setTextColor(60).setFont('helvetica', 'normal').setFontSize(10).text(`Account balance after all recorded payments: ${money(balanceFor(db, p.residentId))}`, M, y)
  y += 40
  doc.setFontSize(9).setTextColor(120).text('Thank you! Please keep this receipt for your records.', M, y)
  footer(doc, `Receipt ${p.receiptNo} · Generated ${fmtDateTime(new Date())}`)
  doc.save(`Receipt-${p.receiptNo}.pdf`)
}

export async function moveOutPdf(db: DB, m: MoveOut) {
  const { jsPDF } = await import('jspdf')
  const res = residentById(db, m.residentId)
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  let y = header(doc, db, 'Move-out Summary', `${fullName(res)} · ${fmtDate(m.date)}`)
  y = table(doc, [
    ['Resident', fullName(res)],
    ['Move-in date', fmtDate(res?.moveInDate)],
    ['Move-out date', fmtDate(m.date)],
    ['Bed released', m.bedId ? bedLabel(db, m.bedId) : 'None'],
    ['Reason', `${m.reasonCategory}${m.reason ? ` — ${m.reason}` : ''}`],
    ['Final balance', money(m.finalBalance)],
    ['Refund', m.refundAmount ? `${money(m.refundAmount)} via ${m.refundMethod}` : 'None'],
    ['Forwarding address', m.forwardingAddress],
  ], y + 6)
  y += 16
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(20).text('Checklist', M, y)
  y += 18
  doc.setFont('helvetica', 'normal').setFontSize(10)
  m.checklist.forEach((c) => { doc.setTextColor(c.done ? 20 : 180, c.done ? 120 : 40, c.done ? 90 : 40).text(`${c.done ? '[x]' : '[  ]'}  ${c.item}`, M + 6, y); y += 16 })
  if (m.notes) { y += 10; paragraphs(doc, `Notes: ${m.notes}`, y, 10) }
  footer(doc, `Move-out record ${m.id} · Completed ${fmtDateTime(m.completedAt)}`)
  doc.save(`Move-out-${fullName(res).replace(/\s+/g, '-')}.pdf`)
}
