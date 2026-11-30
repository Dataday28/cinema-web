interface StateActionProps {
    label: string;
    onClick: () => void;
    autoFocus?: boolean;
}

/** Botón principal de los estados vacío/error (Reintentar, Explorar…). */
export function StateAction({
    label,
    onClick,
    autoFocus = false,
}: StateActionProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            autoFocus={autoFocus}
            className="
                mt-2
                cursor-pointer
                rounded-md
                bg-white
                px-6 py-3
                font-semibold text-black
                transition-colors
                hover:bg-white/80
                focus:outline-none
                focus-visible:ring-2
                focus-visible:ring-sky-400
                focus-visible:ring-offset-2
                focus-visible:ring-offset-[#080a0d]
            "
        >
            {label}
        </button>
    );
}
