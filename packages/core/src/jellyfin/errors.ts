/**
 * Clasificación de errores de las peticiones a Jellyfin (axios del SDK y
 * `fetch`), para mostrar mensajes útiles y decidir qué hacer (reintentar,
 * volver a iniciar sesión…). No se registran cabeceras ni tokens.
 */
export type JellyfinErrorKind =
    /** 401: token inválido/caducado (o credenciales incorrectas en el login). */
    | 'unauthorized'
    /** 403: el usuario no tiene permiso. */
    | 'forbidden'
    /** 404: el elemento ya no existe. */
    | 'not-found'
    /** Sin respuesta: servidor apagado, sin red, CORS, DNS… */
    | 'network'
    /** Se superó el tiempo de espera. */
    | 'timeout'
    /** 5xx u otra respuesta inesperada del servidor. */
    | 'server'
    /** Cancelada a propósito (AbortController): no es un error para el usuario. */
    | 'cancelled'
    | 'unknown';

/** Forma mínima de un error de axios (sin importar axios directamente). */
interface AxiosLikeError {
    isAxiosError: true;
    code?: string;
    response?: { status?: number };
}

function isAxiosLikeError(error: unknown): error is AxiosLikeError {
    return (
        typeof error === 'object' &&
        error !== null &&
        (error as { isAxiosError?: unknown }).isAxiosError === true
    );
}

function getErrorName(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null) return undefined;

    const { name } = error as { name?: unknown };

    return typeof name === 'string' ? name : undefined;
}

/** Estado HTTP de la respuesta, si la hubo. */
export function getErrorStatus(error: unknown): number | undefined {
    return isAxiosLikeError(error)
        ? error.response?.status
        : undefined;
}

function classifyStatus(status: number): JellyfinErrorKind {
    if (status === 401) return 'unauthorized';
    if (status === 403) return 'forbidden';
    if (status === 404) return 'not-found';
    if (status === 408 || status === 504) return 'timeout';
    return 'server';
}

export function classifyJellyfinError(error: unknown): JellyfinErrorKind {
    if (isAxiosLikeError(error)) {
        if (error.code === 'ERR_CANCELED') return 'cancelled';

        if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
            return 'timeout';
        }

        const status = error.response?.status;

        if (status !== undefined) {
            return classifyStatus(status);
        }

        // Petición enviada sin respuesta (ERR_NETWORK y similares).
        return 'network';
    }

    // Cancelación o tiempo agotado de `fetch`/AbortController (DOMException en
    // el navegador). Se reconoce por el nombre: DOMException no existe en
    // todos los entornos (React Native).
    const name = getErrorName(error);

    if (name === 'AbortError') return 'cancelled';
    if (name === 'TimeoutError') return 'timeout';

    // `fetch` lanza TypeError cuando no hay conexión.
    if (error instanceof TypeError) {
        return 'network';
    }

    return 'unknown';
}

const MESSAGES: Record<JellyfinErrorKind, string> = {
    unauthorized: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
    forbidden: 'Tu usuario no tiene permiso para ver este contenido.',
    'not-found': 'Este contenido ya no está disponible en el servidor.',
    network: 'No se puede conectar con el servidor de Jellyfin. Comprueba que está encendido y tu conexión.',
    timeout: 'El servidor de Jellyfin tardó demasiado en responder. Inténtalo de nuevo.',
    server: 'El servidor de Jellyfin devolvió un error. Inténtalo de nuevo en unos momentos.',
    cancelled: 'La operación se canceló.',
    unknown: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
};

/** Mensaje para el usuario según el tipo de error. */
export function getJellyfinErrorMessage(
    errorOrKind: unknown
): string {
    const kind =
        typeof errorOrKind === 'string' && errorOrKind in MESSAGES
            ? errorOrKind as JellyfinErrorKind
            : classifyJellyfinError(errorOrKind);

    return MESSAGES[kind];
}

/** Errores que tiene sentido reintentar (red, timeout, servidor). */
export function isRetryableError(kind: JellyfinErrorKind): boolean {
    return kind === 'network' || kind === 'timeout' || kind === 'server' || kind === 'unknown';
}
