import { requireNativeModule } from 'expo';

/** Lo que devuelve el módulo nativo `DeviceCodecs` (Android, V12.4). */
export interface DeviceCodecCapabilities {
    /** Tipos MIME de los decodificadores del dispositivo ("video/hevc", "audio/ac3"…). */
    decoders: string[];
    /** Resolución máxima por códec de vídeo (h264, hevc, vp9, av1), si hay decodificador. */
    maxVideo: Partial<Record<'h264' | 'hevc' | 'vp9' | 'av1', { width: number; height: number }>>;
    /** Hay decodificador HEVC Main 10 (10 bits, necesario para HDR10). */
    hevcMain10: boolean;
    /** Audio que la salida acepta sin convertir ("ac3", "eac3", "dts"…). */
    passthrough: string[];
    /** Versión de Android (API). */
    sdkInt: number;
}

interface DeviceCodecsNativeModule {
    getCapabilitiesAsync(): Promise<DeviceCodecCapabilities>;
}

const DeviceCodecs = requireNativeModule<DeviceCodecsNativeModule>('DeviceCodecs');

export function getDeviceCodecCapabilities(): Promise<DeviceCodecCapabilities> {
    return DeviceCodecs.getCapabilitiesAsync();
}
