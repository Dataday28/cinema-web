import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
    children: ReactNode;
    /**
     * Ocupa toda la pantalla (límite global) o solo el área de la página
     * (límite por ruta, con el Navbar todavía usable).
     */
    fullScreen?: boolean;
    /**
     * Si cambia (p. ej. la ruta), se sale del estado de error sin remontar
     * los hijos cuando no había error.
     */
    resetKey?: unknown;
}

interface ErrorBoundaryState {
    hasError: boolean;
}

/**
 * Evita la pantalla en blanco si un componente lanza un error al renderizar:
 * muestra un aviso con "Reintentar" (vuelve a montar la vista) e "Ir al inicio".
 * No captura errores de eventos ni de código asíncrono (esos ya se gestionan
 * con estados de error en cada hook).
 *
 * Para reiniciarlo al cambiar de página, pasar `resetKey={location.pathname}`.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    override state: ErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true };
    }

    override componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Error de interfaz capturado:', error, info.componentStack);
    }

    override componentDidUpdate(previousProps: ErrorBoundaryProps) {
        if (
            this.state.hasError &&
            previousProps.resetKey !== this.props.resetKey
        ) {
            this.setState({ hasError: false });
        }
    }

    private handleRetry = () => {
        this.setState({ hasError: false });
    };

    private handleGoHome = () => {
        // Recarga completa: limpia cualquier estado corrupto de la app.
        window.location.assign('/');
    };

    override render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <div
                role="alert"
                className={`
                    flex flex-col items-center justify-center
                    gap-4 px-6 text-center text-white
                    ${this.props.fullScreen
                        ? 'min-h-screen bg-[#080a0d]'
                        : 'min-h-[60vh] pt-28'
                    }
                `}
            >
                <h2 className="text-2xl font-semibold">
                    Algo salió mal al mostrar esta pantalla
                </h2>

                <p className="max-w-md text-white/60">
                    Puedes intentarlo de nuevo o volver al inicio. Si el problema
                    continúa, recarga la página.
                </p>

                <div className="mt-2 flex flex-wrap justify-center gap-3">
                    <button
                        type="button"
                        onClick={this.handleRetry}
                        className="
                            cursor-pointer
                            rounded-md
                            bg-white px-6 py-3
                            font-semibold text-black
                            hover:bg-white/80
                            focus:outline-none
                            focus-visible:ring-2
                            focus-visible:ring-sky-400
                            focus-visible:ring-offset-2
                            focus-visible:ring-offset-[#080a0d]
                        "
                    >
                        Reintentar
                    </button>

                    <button
                        type="button"
                        onClick={this.handleGoHome}
                        className="
                            cursor-pointer
                            rounded-md
                            bg-white/15 px-6 py-3
                            font-semibold text-white
                            hover:bg-white/25
                            focus:outline-none
                            focus-visible:ring-2
                            focus-visible:ring-sky-400
                        "
                    >
                        Ir al inicio
                    </button>
                </div>
            </div>
        );
    }
}
