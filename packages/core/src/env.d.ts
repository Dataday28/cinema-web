/**
 * Globales del entorno que el núcleo puede usar. Lista cerrada a propósito
 * (en React Native, URL y URLSearchParams los instala Expo, estándar WHATWG):
 * solo APIs estándar que existen tanto en los navegadores como en React
 * Native (Hermes + Expo). El `tsconfig` no incluye `DOM`, así que cualquier
 * otra cosa del navegador (window, document, localStorage…) no compila.
 *
 * Solo para la comprobación de tipos del propio núcleo: la web lo compila con
 * los tipos completos del navegador y la app con los de React Native.
 */

declare class URL {
    constructor(url: string, base?: string);
    readonly origin: string;
    readonly protocol: string;
    readonly pathname: string;
    toString(): string;
}

declare class URLSearchParams {
    constructor(init?: string | Record<string, string> | [string, string][]);
    append(name: string, value: string): void;
    set(name: string, value: string): void;
    get(name: string): string | null;
    toString(): string;
}

interface AbortSignal {
    readonly aborted: boolean;
}

declare const console: {
    warn(...data: unknown[]): void;
    error(...data: unknown[]): void;
};
