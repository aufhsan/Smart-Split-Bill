import type {ReactNode} from 'react'
import {Link,Outlet,useLocation} from 'react-router-dom'
import {clearAll} from '../lib/draft'
import AmbientBackground from './AmbientBackground'

type Props = {onSignOut: () => void}
type IconProps = {className?: string}
type Item = {to: string; label: string; icon: (p: IconProps) => JSX.Element; active: (path: string) => boolean}

const svg = (children: ReactNode) => ({className}: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>{children}</svg>
)
const IconHome = svg(<path d="M3 11l9-8 9 8M5 10v10h14V10"/>)
const IconList = svg(<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>)
const IconScan = svg(<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16"/>)
const IconEdit = svg(<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>)
const IconUser = svg(<path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z"/>)
const IconDebt = svg(<path d="M12 2a3 3 0 00-3 3v6a3 3 0 006 0V5a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v4"/>)
const IconOut = svg(<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>)

// Riwayat = halaman /riwayat (aktif juga di detail transaksi).
const NAV: Item[] = [
  {to: '/', label: 'Dashboard', icon: IconHome, active: p => p === '/'},
  {to: '/riwayat', label: 'Riwayat', icon: IconList, active: p => p.startsWith('/riwayat') || p.startsWith('/transaksi')},
  {to: '/profil', label: 'Profil', icon: IconUser, active: p => p.startsWith('/profil')},
  {to: '/utang', label: 'Utang', icon: IconDebt, active: p => p.startsWith('/utang')},
]

const on = 'bg-brand/10 text-brand'
const off = 'text-slate-600 hover:bg-white/60'

export default function AppLayout({onSignOut}: Props) {
  const {pathname} = useLocation()
  // Editor punya bar "Simpan" fixed di bawah sendiri; bottom nav disembunyikan agar tidak bertumpuk.
  const hideBottomNav = pathname === '/baru'
  const scanActive = pathname === '/scan' || pathname === '/verifikasi'

  return <div className="relative isolate min-h-screen w-full overflow-x-clip bg-slate-50/90">
    <AmbientBackground/>
    {/* Navbar atas (md+): brand di kiri. Tablet: + menu (Dashboard, Riwayat, Profil), aksi cepat, Keluar. Desktop: menu & aksi ada di sidebar. */}
    <header className="hidden md:block fixed inset-x-0 top-0 z-40 h-14 border-b border-white/70 bg-white/65 shadow-[0_8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-4 sm:px-6 lg:max-w-none">
        <Link to="/" className="min-w-0 truncate text-lg font-extrabold tracking-tight text-brand">Smart Split Bill</Link>
        <nav aria-label="Menu utama" className="ml-2 flex items-center gap-1 lg:hidden">
          {NAV.map(i => <Link key={i.label} to={i.to} aria-current={i.active(pathname) ? 'page' : undefined}
            className={`rounded-lg px-2.5 py-1.5 text-sm font-semibold ${i.active(pathname) ? on : off}`}>{i.label}</Link>)}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
          <Link to="/scan" onClick={clearAll} className="whitespace-nowrap rounded-lg bg-brand/90 backdrop-blur-md px-3 py-2 text-sm font-bold text-white hover:bg-brand-dark">+ Scan Struk</Link>
          <Link to="/baru" onClick={clearAll} className="whitespace-nowrap rounded-lg border border-brand px-3 py-2 text-sm font-bold text-brand hover:bg-brand/5">Isi Manual</Link>
          <button type="button" onClick={onSignOut} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white/60">Keluar</button>
        </div>
      </div>
    </header>

    {/* Desktop (lg): sidebar kiri tetap di bawah navbar, berisi tombol aksi + menu + Keluar */}
    <aside className="hidden lg:flex fixed bottom-0 left-0 top-14 z-30 w-64 flex-col border-r border-white/70 bg-white/65 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl">
      <div className="space-y-2">
        <Link to="/scan" onClick={clearAll} className="flex min-h-11 items-center justify-center rounded-xl bg-brand/90 backdrop-blur-md px-4 py-2.5 font-bold text-white hover:bg-brand-dark">+ Scan Struk</Link>
        <Link to="/baru" onClick={clearAll} className="flex min-h-11 items-center justify-center rounded-xl border border-brand px-4 py-2.5 font-bold text-brand hover:bg-brand/5">Isi Manual</Link>
      </div>
      <nav aria-label="Menu utama" className="mt-5 flex flex-col gap-1 border-t border-white/70 pt-4">
        <Link to="/" aria-current={pathname === '/' ? 'page' : undefined}
          className={`flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 font-semibold ${pathname === '/' ? on : off}`}>
          <IconHome className="h-5 w-5 shrink-0"/><span className="min-w-0 truncate">Dashboard</span></Link>
        <Link to="/riwayat" aria-current={NAV[1].active(pathname) ? 'page' : undefined}
          className={`flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 font-semibold ${NAV[1].active(pathname) ? on : off}`}>
          <IconList className="h-5 w-5 shrink-0"/><span className="min-w-0 truncate">Riwayat</span></Link>
        <Link to="/utang" aria-current={NAV[3].active(pathname) ? 'page' : undefined}
          className={`flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 font-semibold ${NAV[3].active(pathname) ? on : off}`}>
          <IconDebt className="h-5 w-5 shrink-0"/><span className="min-w-0 truncate">Utang</span></Link>
        <Link to="/profil" aria-current={NAV[2].active(pathname) ? 'page' : undefined}
          className={`flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 font-semibold ${NAV[2].active(pathname) ? on : off}`}>
          <IconUser className="h-5 w-5 shrink-0"/><span className="min-w-0 truncate">Profil</span></Link>
      </nav>
      <button type="button" onClick={onSignOut}
        className="mt-auto flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-slate-600 hover:bg-white/60">
        <IconOut className="h-5 w-5 shrink-0"/><span className="min-w-0 truncate">Keluar</span></button>
    </aside>

    {/* Konten: pb-24 di mobile agar tidak tertutup bottom nav */}
    <div className="min-w-0 pb-24 md:pb-0 md:pt-14 lg:pl-64">
      <div className="mx-auto w-full min-w-0 max-w-7xl"><Outlet/></div>
    </div>

    {/* Mobile (< md): bottom navigation, tombol utama Scan Struk di tengah; Keluar ada di halaman Profil */}
    {!hideBottomNav && <nav aria-label="Menu utama" className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/70 bg-white/65 shadow-[0_-8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl pb-[env(safe-area-inset-bottom)]">
      <div className="grid h-16 grid-cols-6 items-center">
        <MobileLink to="/" label="Dashboard" active={pathname === '/'}><IconHome className="h-6 w-6"/></MobileLink>
        <MobileLink to="/riwayat" label="Riwayat" active={NAV[1].active(pathname)}><IconList className="h-6 w-6"/></MobileLink>
        <Link to="/scan" onClick={clearAll} aria-label="Scan Struk" aria-current={scanActive ? 'page' : undefined}
          className="mx-auto -mt-6 flex h-14 w-14 flex-col items-center justify-center rounded-full bg-brand/90 backdrop-blur-md text-white shadow-lg ring-4 ring-white hover:bg-brand-dark">
          <IconScan className="h-6 w-6"/></Link>
        <MobileLink to="/baru" label="Manual" active={pathname === '/baru'} onClick={clearAll}><IconEdit className="h-6 w-6"/></MobileLink>
        <MobileLink to="/utang" label="Utang" active={NAV[3].active(pathname)}><IconDebt className="h-6 w-6"/></MobileLink>
        <MobileLink to="/profil" label="Profil" active={NAV[2].active(pathname)}><IconUser className="h-6 w-6"/></MobileLink>
      </div>
    </nav>}
  </div>
}

function MobileLink({to,label,active,children,onClick}: {to: string; label: string; active: boolean; children: ReactNode; onClick?: () => void}) {
  return <Link to={to} onClick={onClick} aria-current={active ? 'page' : undefined}
    className={`flex min-w-0 flex-col items-center gap-0.5 px-1 ${active ? 'text-brand' : 'text-slate-600'}`}>
    {children}<span className="max-w-full min-w-0 truncate text-[11px] font-semibold">{label}</span></Link>
}
