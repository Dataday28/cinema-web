import type { Api } from '@jellyfin/sdk';
import { describe, expect, it, vi } from 'vitest';

import { installJellyfinErrorInterceptor, type JellyfinErrorHandlers } from './interceptors';

type Rejected = (error: unknown) => Promise<never>;

/** Api falsa: solo lo que usa el interceptor (axiosInstance.interceptors.response.use). */
function fakeApi() {
    const use = vi.fn<(onFulfilled: unknown, onRejected: Rejected) => number>(() => 0);
    const api = { axiosInstance: { interceptors: { response: { use } } } } as unknown as Api;

    return { api, use, reject: () => use.mock.calls[0]?.[1] as Rejected };
}

function axiosError({ status, url, code, auth }: { status?: number; url?: string; code?: string; auth?: string }) {
    return {
        code,
        response: status === undefined ? undefined : { status },
        config: { url, headers: { get: (name: string) => (name === 'Authorization' ? auth : undefined) } },
    };
}

function setup() {
    const handlers: Required<JellyfinErrorHandlers> = { onUnauthorized: vi.fn(), onNetworkError: vi.fn() };
    const fake = fakeApi();

    installJellyfinErrorInterceptor(fake.api, () => handlers);

    return { handlers, ...fake };
}

describe('installJellyfinErrorInterceptor', () => {
    it('401 → sesión caducada, con la cabecera para ignorar tokens anteriores', async () => {
        const { handlers, reject } = setup();
        const error = axiosError({ status: 401, url: '/Users/Me', auth: 'MediaBrowser Token="abc"' });

        await expect(reject()(error)).rejects.toBe(error);
        expect(handlers.onUnauthorized).toHaveBeenCalledWith('MediaBrowser Token="abc"');
        expect(handlers.onNetworkError).not.toHaveBeenCalled();
    });

    it('401 del login (credenciales incorrectas) no es sesión caducada', async () => {
        const { handlers, reject } = setup();

        await expect(reject()(axiosError({ status: 401, url: '/Users/AuthenticateByName' }))).rejects.toBeDefined();
        expect(handlers.onUnauthorized).not.toHaveBeenCalled();
    });

    it('sin respuesta → posible pérdida de conexión; cancelada a propósito, no', async () => {
        const { handlers, reject } = setup();

        await expect(reject()(axiosError({ code: 'ERR_NETWORK' }))).rejects.toBeDefined();
        await expect(reject()(axiosError({ code: 'ERR_CANCELED' }))).rejects.toBeDefined();
        expect(handlers.onNetworkError).toHaveBeenCalledTimes(1);
    });

    it('otros errores del servidor no avisan de nada', async () => {
        const { handlers, reject } = setup();

        await expect(reject()(axiosError({ status: 500, url: '/Items' }))).rejects.toBeDefined();
        expect(handlers.onUnauthorized).not.toHaveBeenCalled();
        expect(handlers.onNetworkError).not.toHaveBeenCalled();
    });

    it('se instala una sola vez por instancia de axios', () => {
        const { api, use } = setup();

        installJellyfinErrorInterceptor(api, () => ({}));

        expect(use).toHaveBeenCalledTimes(1);
    });
});
