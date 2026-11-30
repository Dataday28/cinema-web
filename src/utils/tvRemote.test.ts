import { describe, expect, it } from 'vitest';

import {
    getHoldSkipSeconds,
    getRemoteAction,
    getTvPreferenceFromSearch,
    hasTvRootEntry,
    isTvModePreference,
    isTvUserAgent,
    resolveTvMode,
    withoutTvRootEntry,
    withTvRootEntry,
} from './tvRemote';

const ANDROID_TV =
    'Mozilla/5.0 (Linux; Android 12; BRAVIA 4K VH2 Build/STT1.211025.001.Z4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const WEBOS =
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0 Safari/537.36 WebAppManager';
const TIZEN =
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0 TV Safari/537.36';
const FIRE_TV =
    'Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7233) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120 Safari/537.36';
const ANDROID_PHONE =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const DESKTOP =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

describe('isTvUserAgent', () => {
    it('reconoce televisores conocidos', () => {
        expect(isTvUserAgent(ANDROID_TV)).toBe(true);
        expect(isTvUserAgent(WEBOS)).toBe(true);
        expect(isTvUserAgent(TIZEN)).toBe(true);
        expect(isTvUserAgent(FIRE_TV)).toBe(true);
    });

    it('no confunde móviles ni escritorio', () => {
        expect(isTvUserAgent(ANDROID_PHONE)).toBe(false);
        expect(isTvUserAgent(DESKTOP)).toBe(false);
    });
});

describe('resolveTvMode', () => {
    it('la preferencia manual manda sobre la detección', () => {
        expect(resolveTvMode('on', DESKTOP)).toBe(true);
        expect(resolveTvMode('off', WEBOS)).toBe(false);
    });

    it('en automático usa el agente de usuario', () => {
        expect(resolveTvMode('auto', WEBOS)).toBe(true);
        expect(resolveTvMode('auto', DESKTOP)).toBe(false);
    });
});

describe('preferencias', () => {
    it('valida valores guardados', () => {
        expect(isTvModePreference('auto')).toBe(true);
        expect(isTvModePreference('tv')).toBe(false);
        expect(isTvModePreference(null)).toBe(false);
    });

    it('lee ?tv= de la URL', () => {
        expect(getTvPreferenceFromSearch('?tv=1')).toBe('on');
        expect(getTvPreferenceFromSearch('?q=x&tv=0')).toBe('off');
        expect(getTvPreferenceFromSearch('?tv=auto')).toBe('auto');
        expect(getTvPreferenceFromSearch('?tv=quizas')).toBeNull();
        expect(getTvPreferenceFromSearch('')).toBeNull();
    });
});

describe('getRemoteAction', () => {
    it('reconoce Atrás de los distintos mandos', () => {
        expect(getRemoteAction({ key: 'GoBack' })).toBe('back');
        expect(getRemoteAction({ key: 'BrowserBack' })).toBe('back');
        expect(getRemoteAction({ key: 'Unidentified', keyCode: 461 })).toBe('back');
        expect(getRemoteAction({ key: 'XF86Back', keyCode: 10009 })).toBe('back');
    });

    it('Retroceso solo es Atrás fuera de un campo de texto', () => {
        expect(getRemoteAction({ key: 'Backspace' })).toBe('back');
        expect(getRemoteAction({ key: 'Backspace', isEditable: true })).toBeNull();
    });

    it('no traduce Escape ni teclas normales', () => {
        expect(getRemoteAction({ key: 'Escape', keyCode: 27 })).toBeNull();
        expect(getRemoteAction({ key: 'ArrowUp', keyCode: 38 })).toBeNull();
        expect(getRemoteAction({ key: 'a', keyCode: 65 })).toBeNull();
    });

    it('reconoce teclas multimedia por nombre o código', () => {
        expect(getRemoteAction({ key: 'MediaPlayPause' })).toBe('playPause');
        expect(getRemoteAction({ key: 'MediaFastForward' })).toBe('fastForward');
        expect(getRemoteAction({ key: 'Unidentified', keyCode: 412 })).toBe('rewind');
        expect(getRemoteAction({ key: 'Unidentified', keyCode: 10252 })).toBe('playPause');
    });
});

describe('entrada raíz del historial', () => {
    it('marca y desmarca sin perder el resto del estado', () => {
        const marked = withTvRootEntry({ from: '/series' });

        expect(hasTvRootEntry(marked)).toBe(true);
        expect(marked.from).toBe('/series');
        expect(withoutTvRootEntry(marked)).toEqual({ from: '/series' });
    });

    it('acepta estados vacíos', () => {
        expect(hasTvRootEntry(null)).toBe(false);
        expect(withTvRootEntry(undefined)).toEqual({ tvRoot: true });
        expect(withoutTvRootEntry(null)).toBeNull();
    });
});

describe('getHoldSkipSeconds', () => {
    it('empieza en 10 s y acelera hasta 60 s', () => {
        expect(getHoldSkipSeconds(0)).toBe(10);
        expect(getHoldSkipSeconds(4)).toBe(10);
        expect(getHoldSkipSeconds(5)).toBe(20);
        expect(getHoldSkipSeconds(12)).toBe(30);
        expect(getHoldSkipSeconds(100)).toBe(60);
    });
});
