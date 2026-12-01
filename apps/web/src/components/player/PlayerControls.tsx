import { useEffect, useRef, useState } from "react";
import type { AudioTrack, SubtitleTrack, TrickplayInfo } from "@jellyfin-cinema/core/types/playback";
//import { formatPlayerTime } from "@jellyfin-cinema/core/utils/time";
import { ProgressBar } from "./ProgressBar";
import { VolumeControl } from "./VolumeControl";
import { TrackMenu } from "./TrackMenu";
import { Captions, Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, SkipForward } from "lucide-react";
import type { SubtitleSize } from "@jellyfin-cinema/core/types/media";

interface ControlButtonProps {
    label: string;
    onClick: () => void;
    children: React.ReactNode;
    active?: boolean;
    className?: string;
    id?: string;
}

function ControlButton({
    label,
    onClick,
    children,
    active = false,
    className = '',
    id,
}: ControlButtonProps) {
    return (
        <button
            id={id}
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={`
                flex
                h-11
                w-11
                items-center
                justify-center
                rounded-full
                transition
                duration-150
                cursor-pointer
                pointer-coarse:h-10
                pointer-coarse:w-10
                pointer-coarse:[&>svg]:size-7

                ${active
                    ? 'bg-white text-black'
                    : 'text-white hover:bg-white/15'
                }
                ${className}
            `}
        >
            {children}
        </button>
    );
}

interface PlayerControlsProps {
    isPlaying: boolean;

    currentTime: number;
    duration: number;

    volume: number;
    isMuted: boolean;

    onPlayPause: () => void;

    onSeek: (
        time: number
    ) => void;

    onVolumeChange: (
        volume: number
    ) => void;

    onMuteToggle: () => void;

    onFullscreen: () => void;

    audioTracks: AudioTrack[];
    subtitleTracks: SubtitleTrack[];

    selectedAudioStreamIndex?: number;
    selectedSubtitleStreamIndex?: number;

    isFullscreen: boolean;

    onAudioChange: (
        index: number
    ) => void;

    onSubtitleChange: (
        index?: number
    ) => void;

    onMenuOpenChange?: (
        open: boolean
    ) => void;

    onSkip: (
        seconds: number
    ) => void;

    subtitleSize: SubtitleSize;

    onSubtitleSizeChange: (
        size: SubtitleSize
    ) => void;

    trickplay?: TrickplayInfo;

    getTrickplayImage?: (
        tileIndex: number
    ) => Promise<string>;

    /** Si hay siguiente episodio, muestra el botón para saltar a él. */
    onNextEpisode?: () => void;
}

export function PlayerControls({
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    onPlayPause,
    onSeek,
    onVolumeChange,
    onMuteToggle,
    onFullscreen,
    audioTracks,
    subtitleTracks,
    selectedAudioStreamIndex,
    selectedSubtitleStreamIndex,
    onAudioChange,
    onSubtitleChange,
    onMenuOpenChange,
    onSkip,
    isFullscreen,
    subtitleSize,
    onSubtitleSizeChange,
    trickplay,
    getTrickplayImage,
    onNextEpisode,
}: PlayerControlsProps) {

    const [trackMenuOpen, setTrackMenuOpen] = useState(false);

    const toggleTrackMenu = () => {
        const next =
            !trackMenuOpen;

        setTrackMenuOpen(next);
        onMenuOpenChange?.(next);
    };

    const trackMenuRef =
        useRef<HTMLDivElement>(
            null
        );

    useEffect(() => {
        if (!trackMenuOpen) {
            return;
        }

        const handlePointerDown = (
            event: PointerEvent
        ) => {
            const target =
                event.target;

            if (
                !(target instanceof Node)
            ) {
                return;
            }

            if (
                !trackMenuRef.current
                    ?.contains(target)
            ) {
                setTrackMenuOpen(false);

                onMenuOpenChange?.(
                    false
                );
            }
        };

        document.addEventListener(
            'pointerdown',
            handlePointerDown
        );

        return () => {
            document.removeEventListener(
                'pointerdown',
                handlePointerDown
            );
        };
    }, [
        trackMenuOpen,
        onMenuOpenChange,
    ]);

    useEffect(() => {
        if (!trackMenuOpen) {
            return;
        }

        const handleKeyDown = (
            event: KeyboardEvent
        ) => {
            if (
                event.key !== 'Escape'
            ) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();

            setTrackMenuOpen(false);

            onMenuOpenChange?.(
                false
            );
        };

        window.addEventListener(
            'keydown',
            handleKeyDown,
            true
        );

        return () => {
            window.removeEventListener(
                'keydown',
                handleKeyDown,
                true
            );
        };
    }, [
        trackMenuOpen,
        onMenuOpenChange,
    ]);


    return (
        <div
            className="
                absolute
                inset-x-0
                bottom-0
                z-30
                pl-[max(1.5rem,env(safe-area-inset-left))]
                pr-[max(1.5rem,env(safe-area-inset-right))]
                pb-[max(1.5rem,env(safe-area-inset-bottom))]
                pt-24
                pointer-coarse:pb-[max(0.5rem,env(safe-area-inset-bottom))]
                pointer-coarse:pt-16
                text-white
                bg-linear-to-t
                from-black/90
                via-black/50
                to-transparent
            "
        >

            <ProgressBar
                currentTime={
                    currentTime
                }
                duration={
                    duration
                }

                trickplay={
                    trickplay
                }

                getTrickplayImage={
                    getTrickplayImage
                }
                
                onSeek={
                    onSeek
                }
            />

            <div
                className="
                    mt-4
                    flex
                    items-center
                    gap-2
                    sm:mt-7
                    pointer-coarse:mt-0
                    sm:gap-4
                "
            >
                {/* En táctil, −10 s / reproducir / +10 s van en el centro de la
                    pantalla (TouchPlaybackControls). */}
                <ControlButton
                    label="Retroceder 10 segundos"
                    onClick={() =>
                        onSkip(-10)
                    }
                    className="pointer-coarse:hidden"
                >
                    <RotateCcw
                        size={38}
                    />
                </ControlButton>

                <ControlButton
                    // Modo TV (V10.4): arriba/abajo con los controles ocultos lo enfoca.
                    id="player-play-pause"
                    label={
                        isPlaying
                            ? 'Pausar'
                            : 'Reproducir'
                    }
                    onClick={
                        onPlayPause
                    }
                    className="pointer-coarse:hidden"
                >
                    {isPlaying ? (
                        <Pause
                            size={38}
                            fill="currentColor"
                        />
                    ) : (
                        <Play
                            size={38}
                            fill="currentColor"
                        />
                    )}
                </ControlButton>

                <ControlButton
                    label="Adelantar 10 segundos"
                    onClick={() =>
                        onSkip(10)
                    }
                    className="pointer-coarse:hidden"
                >
                    <RotateCw
                        size={38}
                    />
                </ControlButton>

                <VolumeControl
                    volume={
                        volume
                    }
                    isMuted={
                        isMuted
                    }
                    onVolumeChange={
                        onVolumeChange
                    }
                    onMuteToggle={
                        onMuteToggle
                    }
                />

                {/* <div
                    className="
                        text-sm
                        text-white/80
                    "
                >
                    {formatPlayerTime(
                        currentTime
                    )}
                    {' / '}
                    {formatPlayerTime(
                        duration
                    )}
                </div> */}

                <div className="flex-1" />

                {onNextEpisode && (
                    <ControlButton
                        label="Siguiente episodio (N)"
                        onClick={onNextEpisode}
                    >
                        <SkipForward
                            size={34}
                            fill="currentColor"
                        />
                    </ControlButton>
                )}

                {/* En móvil sin `relative`: el menú se coloca respecto a toda
                    la barra de controles (ocupa el ancho de la pantalla). */}
                <div
                    ref={trackMenuRef}
                    className="sm:relative"
                >

                    <button
                        type="button"
                        onClick={
                            toggleTrackMenu
                        }
                        aria-label="Audio y subtítulos"
                        title="Audio y subtítulos"
                        className={`
                        flex
                        h-11
                        w-11
                        items-center
                        justify-center
                        rounded-full
                        transition
                        duration-150
                        cursor-pointer
                        pointer-coarse:h-10
                        pointer-coarse:w-10
                        pointer-coarse:[&>svg]:size-7

                        ${trackMenuOpen
                                ? 'bg-white text-black'
                                : 'text-white hover:bg-white/15'
                            }
                    `}
                    >
                        <Captions
                            size={38}
                        />
                    </button>

                    {trackMenuOpen && (
                        <TrackMenu
                            audioTracks={
                                audioTracks
                            }
                            subtitleTracks={
                                subtitleTracks
                            }
                            selectedAudioStreamIndex={
                                selectedAudioStreamIndex
                            }
                            selectedSubtitleStreamIndex={
                                selectedSubtitleStreamIndex
                            }
                            onAudioChange={
                                onAudioChange
                            }
                            onSubtitleChange={
                                onSubtitleChange
                            }
                            onClose={() =>
                                setTrackMenuOpen(
                                    false
                                )
                            }
                            subtitleSize={subtitleSize}
                            onSubtitleSizeChange={onSubtitleSizeChange}
                        />
                    )}

                </div>

                <ControlButton
                    label={
                        isFullscreen
                            ? 'Salir de pantalla completa'
                            : 'Pantalla completa'
                    }
                    onClick={
                        onFullscreen
                    }
                >
                    {isFullscreen ? (
                        <Minimize size={30} />
                    ) : (
                        <Maximize size={38} />
                    )}
                </ControlButton>
            </div>


        </div>
    );
}