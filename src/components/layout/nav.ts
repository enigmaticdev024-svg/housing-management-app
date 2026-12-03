import {
  BedDouble, Building2, Calculator, CalendarClock, ClipboardList, FileSignature, FileSpreadsheet, HandCoins, LayoutDashboard,
  LogOut as MoveOutIcon, Pill, Settings, ShieldAlert, Truck, Users, UtensilsCrossed, Handshake, type LucideIcon,
} from 'lucide-react'

export interface NavItem { to: string; label: string; icon: LucideIcon; future?: boolean }

export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Residents',
    items: [
      { to: '/intake', label: 'Intake & Applications', icon: ClipboardList },
      { to: '/residents', label: 'Residents', icon: Users },
      { to: '/rooms', label: 'Rooms & Beds', icon: BedDouble },
      { to: '/house-rules', label: 'House Rules', icon: FileSignature },
      { to: '/move-outs', label: 'Move-outs', icon: MoveOutIcon },
    ],
  },
  {
    title: 'Care',
    items: [
      { to: '/medications', label: 'Medications', icon: Pill },
      { to: '/appointments', label: 'Appointments', icon: CalendarClock },
      { to: '/incidents', label: 'Incident Reports', icon: ShieldAlert },
    ],
  },
  {
    title: 'Finance',
    items: [
      { to: '/payments', label: 'Resident Payments', icon: HandCoins },
      { to: '/accounting', label: 'Accounting', icon: Calculator },
    ],
  },
  {
    title: 'Admin',
    items: [
      { to: '/reports', label: 'Search & Reports', icon: FileSpreadsheet },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
  {
    title: 'Future phases',
    items: [
      { to: '/future/pantry', label: 'Food Pantry', icon: UtensilsCrossed, future: true },
      { to: '/future/vendors', label: 'Vendors', icon: Truck, future: true },
      { to: '/future/referrals', label: 'Referral Sources', icon: Handshake, future: true },
      { to: '/future/locations', label: 'Locations & Staff', icon: Building2, future: true },
    ],
  },
]

export const MOBILE_TABS: NavItem[] = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/residents', label: 'Residents', icon: Users },
  { to: '/medications', label: 'Meds', icon: Pill },
  { to: '/payments', label: 'Payments', icon: HandCoins },
]
