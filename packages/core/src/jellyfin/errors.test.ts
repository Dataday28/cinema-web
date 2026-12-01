import { describe, expect, it } from 'vitest';
import {
    classifyJellyfinError,
    getErrorStatus,
    getJellyfinErrorMessage,
    isRetryableError,
} from './errors';

/** Error con la forma de axios (sin importar axios). */
function axiosError(options: { code?: string; status?: number }) {
    return {
        isAxiosError: true as const,
        code: options.code,
        response: options.status !== undefined
            ? { status: options.status }
            : undefined,
    };
}

describe('classifyJellyfinError', () => {
    it.each([
        [401, 'unauthorized'],
        [403, 'forbidden'],
        [404, 'not-found'],
        [408, 'timeout'],
        [504, 'timeout'],
        [500, 'server'],
        [502, 'server'],
    ] as const)('HTTP %i → %s', (status, kind) => {
        expect(classifyJellyfinError(axiosError({ status }))).toBe(kind);
    });

    it('sin respuesta del servidor → network', () => {
        expect(classifyJellyfinError(axiosError({ code: 'ERR_NETWORK' }))).toBe('network');
    });

    it('tiempo de espera de axios → timeout', () => {
        expect(classifyJellyfinError(axiosError({ code: 'ECONNABORTED' }))).toBe('timeout');
        expect(classifyJellyfinError(axiosError({ code: 'ETIMEDOUT' }))).toBe('timeout');
    });

    it('petición cancelada → cancelled (no es un error para el usuario)', () => {
        expect(classifyJellyfinError(axiosError({ code: 'ERR_CANCELED' }))).toBe('cancelled');
        expect(classifyJellyfinError(new DOMException('abortado', 'AbortError'))).toBe('cancelled');
    });

    it('cancelación o tiempo agotado sin DOMException (React Native) → por el nombre', () => {
        const abort = Object.assign(new Error('abortado'), { name: 'AbortError' });
        const timeout = Object.assign(new Error('tarde'), { name: 'TimeoutError' });

        expect(classifyJellyfinError(abort)).toBe('cancelled');
        expect(classifyJellyfinError(timeout)).toBe('timeout');
        expect(classifyJellyfinError(new DOMException('tarde', 'TimeoutError'))).toBe('timeout');
    });

    it('TypeError de fetch → network', () => {
        expect(classifyJellyfinError(new TypeError('Failed to fetch'))).toBe('network');
    });

    it('cualquier otra cosa → unknown', () => {
        expect(classifyJellyfinError(new Error('x'))).toBe('unknown');
        expect(classifyJellyfinError(null)).toBe('unknown');
        expect(classifyJellyfinError('texto')).toBe('unknown');
    });
});

describe('getJellyfinErrorMessage', () => {
    it('acepta un tipo ya clasificado', () => {
        expect(getJellyfinErrorMessage('unauthorized')).toMatch(/sesión ha caducado/);
    });

    it('acepta el error original', () => {
        expect(getJellyfinErrorMessage(axiosError({ code: 'ERR_NETWORK' })))
            .toMatch(/No se puede conectar/);
    });

    it('un texto que no es un tipo se trata como error desconocido', () => {
        expect(getJellyfinErrorMessage('cualquier cosa')).toMatch(/inesperado/);
    });
});

describe('getErrorStatus', () => {
    it('devuelve el estado HTTP solo si hubo respuesta', () => {
        expect(getErrorStatus(axiosError({ status: 500 }))).toBe(500);
        expect(getErrorStatus(axiosError({ code: 'ERR_NETWORK' }))).toBeUndefined();
        expect(getErrorStatus(new Error('x'))).toBeUndefined();
    });
});

describe('isRetryableError', () => {
    it('reintentar solo tiene sentido en fallos temporales', () => {
        expect(isRetryableError('network')).toBe(true);
        expect(isRetryableError('timeout')).toBe(true);
        expect(isRetryableError('server')).toBe(true);
        expect(isRetryableError('unauthorized')).toBe(false);
        expect(isRetryableError('not-found')).toBe(false);
        expect(isRetryableError('cancelled')).toBe(false);
    });
});
