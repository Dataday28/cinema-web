import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { LogOut, Server, Settings } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useMediaDetails } from '../../context/MediaDetailsContext'
import { NavbarSearch } from './NavbarSearch'

const links = [
	{ label: 'Inicio', href: '/', end: true },
	{ label: 'Películas', href: '/peliculas', end: false },
	{ label: 'Series', href: '/series', end: false },
	{ label: 'Mi lista', href: '/mi-lista', end: false },
]

const desktopLinkClassName = (isActive: boolean) =>
	`relative flex min-h-18 items-center text-[15px] font-medium transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 ${
		isActive
			? 'text-white after:absolute after:bottom-5.75 after:left-0 after:h-0.75 after:w-full after:rounded-full after:bg-cyan-400'
			: 'text-white/80'
	}`

function Navbar() {
	const [menuOpen, setMenuOpen] = useState(false)
	const [profileMenuOpen, setProfileMenuOpen] = useState(false)
	const profileMenuRef = useRef<HTMLDivElement>(null)
	const profileButtonRef = useRef<HTMLButtonElement>(null)
	const [isScrolled, setIsScrolled] = useState(false)
	const { session, logout } = useAuth()
	const { closeMediaDetails } = useMediaDetails()
	const navigate = useNavigate()
	const location = useLocation()

	// Búsqueda en móvil (V9.2): la lupa abre un campo a todo el ancho bajo la
	// barra. En /buscar se muestra siempre (ahí está el término actual).
	const isSearchPage = location.pathname === '/buscar'
	const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
	const showMobileSearch = mobileSearchOpen || isSearchPage
	const headerRef = useRef<HTMLElement>(null)
	const menuButtonRef = useRef<HTMLButtonElement>(null)
	const searchButtonRef = useRef<HTMLButtonElement>(null)
	const mobileSearchRef = useRef<HTMLDivElement>(null)

	// Al cambiar de página se cierran el menú y la búsqueda móviles (también si
	// se navega sin usar sus enlaces: logo, Atrás, perfil…). Ajuste en render.
	const [currentPath, setCurrentPath] = useState(location.pathname)

	if (currentPath !== location.pathname) {
		setCurrentPath(location.pathname)
		setMenuOpen(false)
		setMobileSearchOpen(false)
	}

	const toggleMenu = () => {
		setMenuOpen((isOpen) => !isOpen)
		setMobileSearchOpen(false)
	}

	const handleSearchButton = () => {
		setMenuOpen(false)

		if (isSearchPage) {
			// El campo ya está visible: llevar el foco (y el teclado) a él.
			mobileSearchRef.current?.querySelector('input')?.focus()
			return
		}

		setMobileSearchOpen((isOpen) => !isOpen)
	}

	// Escape (con el campo vacío) cierra la búsqueda y devuelve el foco a la lupa.
	const handleMobileSearchKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Escape' && !isSearchPage) {
			setMobileSearchOpen(false)
			searchButtonRef.current?.focus()
		}
	}

	// Menú móvil: Escape o tocar fuera de la barra lo cierran.
	useEffect(() => {
		if (!menuOpen) return

		const handlePointerDown = (event: PointerEvent) => {
			if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
				setMenuOpen(false)
			}
		}
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				setMenuOpen(false)
				menuButtonRef.current?.focus()
			}
		}

		document.addEventListener('pointerdown', handlePointerDown)
		document.addEventListener('keydown', handleKeyDown)
		return () => {
			document.removeEventListener('pointerdown', handlePointerDown)
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [menuOpen])

	const username = session?.username ?? ''
	const userInitial = username.trim().charAt(0).toUpperCase() || '?'

	const handleLogout = () => {
		setProfileMenuOpen(false)
		closeMediaDetails()
		logout()
		navigate('/login', { replace: true })
	}

	useEffect(() => {
		if (!profileMenuOpen) return

		const handlePointerDown = (event: PointerEvent) => {
			if (event.target instanceof Node && !profileMenuRef.current?.contains(event.target)) {
				setProfileMenuOpen(false)
			}
		}
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				setProfileMenuOpen(false)
				profileButtonRef.current?.focus()
			}
		}

		document.addEventListener('pointerdown', handlePointerDown)
		document.addEventListener('keydown', handleKeyDown)
		return () => {
			document.removeEventListener('pointerdown', handlePointerDown)
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [profileMenuOpen])

	useEffect(() => {
		const updateScrollState = () => setIsScrolled(window.scrollY > 0)

		updateScrollState()
		window.addEventListener('scroll', updateScrollState, { passive: true })

		return () => window.removeEventListener('scroll', updateScrollState)
	}, [])

	// Móvil: sin márgenes laterales (antes desbordaba a 360 px) y con el margen
	// seguro superior (muesca / pantalla completa). Escritorio sin cambios.
	return (
		<header ref={headerRef} data-spatial-layer="fixed" className={`fixed inset-x-0 top-0 z-50 px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:mx-10 sm:px-8 rounded-b-3xl text-white transition-colors duration-500 ${isScrolled ? 'bg-linear-to-b from-black/90 via-black/60 to-transparent backdrop-blur-sm' : 'bg-transparent'}`}>
			<nav
				aria-label="Navegación principal"
				className="mx-auto flex min-h-18 max-w-[1800px] items-center gap-4 px-3 sm:gap-8 sm:px-8 lg:px-12"
			>
				<Link
					aria-label="Jellyfin, inicio"
					className="flex shrink-0 items-center gap-2.5"
					to="/"
				>
					<svg aria-hidden="true" className="h-9 w-9" viewBox="0 0 40 40" fill="none">
						<defs>
							<linearGradient id="jellyfin-mark" x1="8" y1="6" x2="32" y2="35" gradientUnits="userSpaceOnUse">
								<stop stopColor="#D45BDF" />
								<stop offset="1" stopColor="#39C9F2" />
							</linearGradient>
						</defs>
						<path d="M20 3.5c1.8 0 3.4.9 4.4 2.5l12 21.1c2 3.6-.5 8.1-4.6 8.1H8.2c-4.1 0-6.6-4.5-4.6-8.1l12-21.1c1-1.6 2.6-2.5 4.4-2.5Z" stroke="url(#jellyfin-mark)" strokeWidth="4.5" />
						<path d="m20 15.1 5.4 9.5H14.6l5.4-9.5Z" fill="url(#jellyfin-mark)" />
					</svg>
					<span className="text-[21px] font-semibold tracking-[-0.4px]">Jellyfin</span>
				</Link>

				<div className="hidden h-full items-center gap-8 md:flex">
					{/* NavLink pone aria-current="page" en el enlace activo. */}
					{links.map((link) => (
						<NavLink
							className={({ isActive }) => desktopLinkClassName(isActive)}
							to={link.href}
							end={link.end}
							key={link.label}
						>
							{link.label}
						</NavLink>
					))}
				</div>

				<div className="ml-auto flex items-center gap-2 sm:gap-6">
					<NavbarSearch />

					<button
						ref={searchButtonRef}
						type="button"
						aria-label={showMobileSearch && !isSearchPage ? 'Cerrar búsqueda' : 'Buscar'}
						aria-expanded={showMobileSearch}
						aria-controls="mobile-search"
						onClick={handleSearchButton}
						className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300 sm:hidden"
					>
						<svg aria-hidden="true" className="h-5.5 w-5.5" viewBox="0 0 24 24" fill="none">
							<circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8" />
							<path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
						</svg>
					</button>

					<div
						className="relative"
						ref={profileMenuRef}
						onBlur={(event) => {
							if (!event.currentTarget.contains(event.relatedTarget)) setProfileMenuOpen(false)
						}}
					>
						<button
							aria-label={username ? `Perfil de ${username}` : 'Perfil de usuario'}
							aria-expanded={profileMenuOpen}
							aria-controls="profile-menu"
							title={username || undefined}
							className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-full bg-linear-to-br from-fuchsia-500 to-blue-500 text-sm font-semibold shadow-lg shadow-blue-950/30 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
							onClick={() => setProfileMenuOpen((isOpen) => !isOpen)}
							ref={profileButtonRef}
							type="button"
						>
							<span aria-hidden="true">{userInitial}</span>
						</button>
						{profileMenuOpen && (
							<div id="profile-menu" data-dismissable className="absolute right-0 top-full mt-3 w-56 rounded-xl border border-white/10 bg-zinc-950/95 p-2 text-sm shadow-xl backdrop-blur-xl">
								{username && (
									<div className="mb-1 border-b border-white/10 px-3 pb-2.5 pt-1.5">
										<p className="text-xs text-white/50">Sesión iniciada como</p>
										<p className="truncate font-semibold text-white">{username}</p>
									</div>
								)}
								<Link to="/settings" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:outline-none">
									<Settings aria-hidden="true" className="h-4 w-4" />
									Configuración
								</Link>
								<Link to="/servidor" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:outline-none">
									<Server aria-hidden="true" className="h-4 w-4" />
									Cambiar servidor
								</Link>
								<button type="button" onClick={handleLogout} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:outline-none">
									<LogOut aria-hidden="true" className="h-4 w-4" />
									Cerrar sesión
								</button>
							</div>
						)}
					</div>

					<button
						aria-expanded={menuOpen}
						aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
						aria-controls="mobile-menu"
						className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 cursor-pointer items-center justify-center rounded-md text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300 md:hidden"
						onClick={toggleMenu}
						ref={menuButtonRef}
						type="button"
					>
						<svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="none">
							{menuOpen ? (
								<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
							) : (
								<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
							)}
						</svg>
					</button>
				</div>
			</nav>

			{showMobileSearch && (
				<div
					id="mobile-search"
					ref={mobileSearchRef}
					data-dismissable={isSearchPage ? undefined : true}
					onKeyDown={handleMobileSearchKeyDown}
					className="px-3 pb-2 sm:hidden"
				>
					{/* Foco automático solo al abrirlo con la lupa (no al cargar /buscar). */}
					<NavbarSearch variant="mobile" autoFocus={mobileSearchOpen} />
				</div>
			)}

			{menuOpen && (
				<div id="mobile-menu" data-dismissable className="border-t border-white/10 bg-black/90 px-5 py-3 backdrop-blur-xl md:hidden">
					<div className="mx-auto flex max-w-[1800px] flex-col">
						{links.map((link) => (
							<NavLink
								className={({ isActive }) => `border-b border-white/10 py-3 pointer-coarse:py-3.5 text-sm pointer-coarse:text-base last:border-0 focus-visible:outline-2 focus-visible:outline-cyan-300 ${isActive ? 'text-cyan-300' : 'text-white/85'}`}
								to={link.href}
								end={link.end}
								key={link.label}
								onClick={() => setMenuOpen(false)}
							>
								{link.label}
							</NavLink>
						))}
					</div>
				</div>
			)}
		</header>
	)
}

export default Navbar
