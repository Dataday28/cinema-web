import {
    useEffect,
    useEffectEvent,
    useState,
    type FormEvent,
    type KeyboardEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';

const SEARCH_PATH = '/buscar';
const DEBOUNCE_MS = 300;

interface DraftState {
    /** Lo que hay escrito en el input. */
    value: string;
    /** Último término enviado a la URL (o leído de ella). */
    synced: string;
}

interface NavbarSearchProps {
    /**
     * desktop: campo compacto en la barra (oculto en `< sm`).
     * mobile: campo a todo el ancho en el panel desplegable del Navbar.
     */
    variant?: 'desktop' | 'mobile';
    /** Enfocar al montarse (al abrir el panel móvil con la lupa). */
    autoFocus?: boolean;
}

const FORM_CLASS: Record<NonNullable<NavbarSearchProps['variant']>, string> = {
    desktop: 'hidden h-10 w-[min(24vw,280px)] sm:flex',
    mobile: 'flex h-11 w-full',
};

// 16 px en móvil: los navegadores móviles hacen zoom al enfocar campos más pequeños.
const INPUT_TEXT_CLASS: Record<NonNullable<NavbarSearchProps['variant']>, string> = {
    desktop: 'text-xs',
    mobile: 'text-base',
};

/**
 * Buscador del Navbar. Escribe en la URL (/buscar?q=) con debounce: la
 * primera búsqueda añade una entrada al historial (Atrás vuelve a la página
 * anterior) y las siguientes la reemplazan.
 */
export function NavbarSearch({ variant = 'desktop', autoFocus = false }: NavbarSearchProps) {
    const location = useLocation();
    const navigate = useNavigate();

    const isSearchPage = location.pathname === SEARCH_PATH;
    const urlQuery = isSearchPage
        ? new URLSearchParams(location.search).get('q') ?? ''
        : '';

    const [draft, setDraft] = useState<DraftState>({
        value: urlQuery,
        synced: urlQuery,
    });

    // La URL cambió desde fuera (Atrás, enlace del Navbar…): reflejarla.
    if (draft.synced !== urlQuery) {
        setDraft({ value: urlQuery, synced: urlQuery });
    }

    const commit = (term: string) => {
        if (term === '' && !isSearchPage) {
            setDraft((current) => ({ ...current, synced: '' }));
            return;
        }

        setDraft((current) => ({ ...current, synced: term }));

        navigate(
            term ? `${SEARCH_PATH}?q=${encodeURIComponent(term)}` : SEARCH_PATH,
            { replace: isSearchPage }
        );
    };

    const onDebounced = useEffectEvent((term: string) => commit(term));

    const pendingTerm = draft.value.trim();

    useEffect(() => {
        if (pendingTerm === draft.synced) return;

        const timer = window.setTimeout(
            () => onDebounced(pendingTerm),
            DEBOUNCE_MS
        );

        return () => window.clearTimeout(timer);
    }, [pendingTerm, draft.synced]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        commit(pendingTerm);
    };

    const clear = () => {
        setDraft((current) => ({ ...current, value: '' }));
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape' && draft.value) {
            event.preventDefault();
            event.stopPropagation();
            clear();
        }
    };

    return (
        <form
            role="search"
            onSubmit={handleSubmit}
            className={`${FORM_CLASS[variant]} items-center gap-2.5 rounded-full border border-white/10 bg-black/40 px-4 text-white/65 transition-colors focus-within:border-white/30`}
        >
            <svg aria-hidden="true" className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" fill="none">
                <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8" />
                <path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>

            <input
                aria-label="Buscar películas, series o episodios"
                className={`min-w-0 flex-1 bg-transparent ${INPUT_TEXT_CLASS[variant]} text-white outline-none placeholder:text-white/60 [&::-webkit-search-cancel-button]:hidden`}
                placeholder="Buscar películas, series..."
                type="search"
                // Teclado móvil con la tecla "Buscar"; el formulario ya busca al enviarlo.
                enterKeyHint="search"
                autoFocus={autoFocus}
                autoComplete="off"
                spellCheck={false}
                value={draft.value}
                onChange={(event) =>
                    setDraft((current) => ({ ...current, value: event.target.value }))
                }
                onKeyDown={handleKeyDown}
            />

            {draft.value && (
                <button
                    type="button"
                    onClick={clear}
                    aria-label="Borrar búsqueda"
                    className="flex h-6 w-6 pointer-coarse:h-9 pointer-coarse:w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
                >
                    <X size={14} />
                </button>
            )}
        </form>
    );
}
