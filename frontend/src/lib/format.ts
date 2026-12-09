import { format, isToday } from 'date-fns'
import type { Sector } from '@/lib/admin'
import type { Role } from '@/lib/auth'
import type { TicketDetail } from '@/lib/conversation'

const brazilianPhone = /^55(\d{2})(\d{4,5})(\d{4})$/

export function formatPhone(digits: string) {
  const match = brazilianPhone.exec(digits)
  if (!match) {
    return `+${digits}`
  }
  return `+55 (${match[1]}) ${match[2]}-${match[3]}`
}

export function dialPhone(digits: string) {
  const match = brazilianPhone.exec(digits)
  return match ? `440${match[1]}${match[2]}${match[3]}` : digits.replace(/\D/g, '')
}

export const roleLabels: Record<Role, string> = {
  agent: 'Atendente',
  supervisor: 'Supervisor',
  admin: 'Administrador',
}

export function formatCnpj(cnpj: string) {
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`
}

const organizationSeparator = ' — '

export function organizationLabel(name: string, municipality: string | null) {
  return municipality ? `${name}${organizationSeparator}${municipality}` : name
}

// Desfaz o rótulo de organizationLabel: devolve o nome, sem o município.
export function organizationNameFromLabel(label: string | null) {
  const [name] = (label ?? '').split(organizationSeparator)
  return name.trim()
}

export function contactHeading(name: string, organization: TicketDetail['organization']) {
  return organization
    ? `${name} · ${organizationLabel(organization.name, organization.municipality.name)}`
    : name
}

export function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export function normalizeCnpj(value: string) {
  return value.replace(/[\s./-]/g, '').toUpperCase()
}

function cnpjCheckDigit(prefix: string) {
  let sum = 0
  let weight = 2
  for (let i = prefix.length - 1; i >= 0; i--) {
    sum += (prefix.charCodeAt(i) - 48) * weight
    weight = weight === 9 ? 2 : weight + 1
  }
  const rest = sum % 11
  return rest < 2 ? '0' : String(11 - rest)
}

export function isValidCnpj(value: string) {
  const cnpj = normalizeCnpj(value)
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) {
    return false
  }
  return (
    cnpjCheckDigit(cnpj.slice(0, 12)) === cnpj[12] && cnpjCheckDigit(cnpj.slice(0, 13)) === cnpj[13]
  )
}

export function normalizePhone(value: string) {
  return value.replace(/[\s()+.-]/g, '')
}

export const connectionLabels: Record<
  Sector['connectionStatus'],
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  connected: { label: 'Conectado', tone: 'success' },
  connecting: { label: 'Conectando', tone: 'warning' },
  disconnected: { label: 'Desconectado', tone: 'neutral' },
  logged_out: { label: 'Requer QR code', tone: 'danger' },
}

export function formatDateTime(value: string) {
  return format(new Date(value), 'dd/MM/yyyy HH:mm')
}

export function formatDate(value: string) {
  return format(new Date(value), 'dd/MM/yyyy')
}

export function formatTime(value: string) {
  return format(new Date(value), 'HH:mm')
}

export function formatMessageTime(value: string) {
  const date = new Date(value)
  return format(date, isToday(date) ? 'HH:mm' : 'dd/MM HH:mm')
}

export function formatElapsed(value: string, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(value)) / 60_000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
  const months = Math.floor(days / 30)
  if (months < 12) return `há ${months} ${months === 1 ? 'mês' : 'meses'}`
  const years = Math.floor(months / 12)
  return `há ${years} ${years === 1 ? 'ano' : 'anos'}`
}

export const ticketStatusLabels: Record<
  'queued' | 'in_progress' | 'pending' | 'closed',
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  queued: { label: 'Na fila', tone: 'warning' },
  in_progress: { label: 'Em atendimento', tone: 'success' },
  pending: { label: 'Pendente', tone: 'warning' },
  closed: { label: 'Encerrado', tone: 'neutral' },
}

export type ClosureKind = 'resolved' | 'transferred' | 'cancelled' | 'merged'

export const closureTypeLabels: Record<ClosureKind, string> = {
  resolved: 'Encerrado',
  transferred: 'Transferido',
  cancelled: 'Cancelado',
  merged: 'Mesclado',
}

export function ticketStatusLabel(
  status: keyof typeof ticketStatusLabels,
  closureType: ClosureKind | null,
) {
  return closureType === 'cancelled' || closureType === 'merged'
    ? { label: closureTypeLabels[closureType], tone: 'neutral' as const }
    : ticketStatusLabels[status]
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

export function formatDuration(seconds: number) {
  const total = Math.floor(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export function formatAverageTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 1) {
    return 'menos de 1 min'
  }
  if (minutes < 60) {
    return `${minutes} min`
  }
  return formatHoursMinutes(minutes)
}

function formatHoursMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`
}

export function formatIdleTime(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (minutes < 1) {
    return 'agora'
  }
  if (minutes < 60) {
    return `${minutes} min`
  }
  if (minutes < 24 * 60) {
    return formatHoursMinutes(minutes)
  }
  const days = Math.floor(minutes / (24 * 60))
  return `${days} ${days === 1 ? 'dia' : 'dias'}`
}

export function formatDay(day: string) {
  return day.split('-').reverse().join('/')
}
