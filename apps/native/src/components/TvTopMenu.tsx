import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, BackHandler, Pressable, StyleSheet, Text, TVFocusGuideView, View } from 'react-native';

import { useAppSession } from '../context/AppSession';
import { useTvMenu } from '../context/TvMenu';
import { TV_SAFE_X, TV_TOP_MENU_HEIGHT } from '../theme/tv';
import { ProfilePopover } from './ProfileMenu';

/**
 * Tras volver de otra pantalla (detalles, reproductor), Atrás se ignora este
 * tiempo: una pulsación de más no debe sacar de la sección a Inicio.
 */
const BACK_GUARD_MS = 600;

type PressableRef = ComponentRef<typeof Pressable>;

/** `requestTVFocus` existe en las vistas de react-native-tvos, pero no está en los tipos. */
function focusView(view: PressableRef | null) {
    (view as unknown as { requestTVFocus?: () => void } | null)?.requestTVFocus?.();
}

/** Secciones que se muestran solo con un icono. */
const ICON_ONLY: Record<string, 'search'> = { search: 'search' };

/**
 * Menú superior de la TV (V12.7b), como la cabecera de la web: transparente,
 * solo texto (Buscar, solo la lupa), centrado, y el perfil (solo la inicial) a
 * la derecha. El foco se marca con fondo blanco y texto negro (V12.7i). Al
 * mover el foco por él se cambia de sección sin pulsar Aceptar, como en Netflix
 * o Prime Video. Se oculta al bajar al contenido y vuelve al subir (`TvMenu`).
 * Recuerda el último elemento enfocado (`autoFocus`): al subir, el foco cae en
 * la sección actual.
 */
export function TvTopMenu({ state, descriptors, navigateToTab }: BottomTabBarProps) {
    const menu = useTvMenu();
    const { session, changeServer, logout } = useAppSession();
    const [profileOpen, setProfileOpen] = useState(false);
    // V12.7f6: al cerrar el menú de perfil, el foco vuelve al avatar.
    const avatarRef = useRef<PressableRef>(null);
    // V12.7h3: botón de cada sección, para llevar el foco a Inicio con Atrás.
    const itemRefs = useRef<Record<string, PressableRef | null>>({});
    // Al día en cada render; el manejador de Atrás se registra una vez por foco.
    const stateRef = useRef(state);
    const navigateRef = useRef(navigateToTab);

    stateRef.current = state;
    navigateRef.current = navigateToTab;

    const closeProfile = () => {
        setProfileOpen(false);
        setTimeout(() => focusView(avatarRef.current), 50);
    };

    // Atrás en otra sección (V12.7h3): vuelve a Inicio y el foco pasa a su botón
    // del menú (antes se quedaba marcado el de la sección anterior). En Inicio,
    // lo decide el layout (confirmar la salida). Mientras haya otra pantalla
    // encima (detalles, reproductor) no se escucha.
    useFocusEffect(
        useCallback(() => {
            const focusedAt = Date.now();
            const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
                const { routes, index } = stateRef.current;

                if (index === 0) return false;
                if (Date.now() - focusedAt < BACK_GUARD_MS) return true;

                const home = routes[0];

                navigateRef.current(home.key);
                setTimeout(() => focusView(itemRefs.current[home.name] ?? null), 50);

                return true;
            });

            return () => subscription.remove();
        }, [])
    );
    const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Con el menú de perfil abierto el foco está en él: el menú superior sigue visible.
    const visible = !menu || menu.menuFocused || menu.contentAtTop || profileOpen;
    const opacity = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: 200, useNativeDriver: true }).start();
    }, [opacity, visible]);

    useEffect(
        () => () => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
        },
        []
    );

    // Al pasar de un elemento a otro llega el blur antes que el focus: se
    // espera un momento para no ocultar el menú entre los dos.
    const onItemFocus = () => {
        if (blurTimer.current) clearTimeout(blurTimer.current);
        menu?.setMenuFocused(true);
    };
    const onItemBlur = () => {
        if (blurTimer.current) clearTimeout(blurTimer.current);
        blurTimer.current = setTimeout(() => menu?.setMenuFocused(false), 80);
    };

    const chooseProfile = (action: () => void) => {
        setProfileOpen(false);
        action();
    };


    return (
        <Animated.View style={[styles.menu, { opacity }]} pointerEvents="box-none">
            {/* Degradado suave para que el texto se lea sobre imágenes claras. */}
            <LinearGradient
                colors={['rgba(0,0,0,0.75)', 'rgba(0,0,0,0)']}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />

            <TVFocusGuideView autoFocus style={styles.bar}>
                {/* Mismo ancho a los dos lados para que las secciones queden centradas. */}
                <View style={styles.side} />

                <View style={styles.items}>
                    {state.routes.map((route, index) => {
                        const active = index === state.index;
                        const title = descriptors[route.key]?.options.title ?? route.name;
                        const icon = ICON_ONLY[route.name];

                        return (
                            <Pressable
                                // Por nombre, no por `route.key`: la clave de la ruta cambia la
                                // primera vez que se abre la sección y el botón se volvía a
                                // crear, perdiendo el foco (Android lo mandaba a "Inicio").
                                key={route.name}
                                ref={(view) => {
                                    itemRefs.current[route.name] = view;
                                }}
                                onFocus={() => {
                                    onItemFocus();
                                    if (!active) navigateToTab(route.key);
                                }}
                                onBlur={onItemBlur}
                                onPress={() => {
                                    if (!active) navigateToTab(route.key);
                                }}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: active }}
                                accessibilityLabel={title}
                                style={({ focused }) => [styles.item, focused && styles.itemFocused]}
                            >
                                {({ focused }) =>
                                    icon ? (
                                        <Ionicons name={icon} size={20} color={focused ? '#000' : active ? '#fff' : '#a1a1aa'} />
                                    ) : (
                                        <Text
                                            style={[styles.label, active && styles.labelActive, focused && styles.labelFocused]}
                                            numberOfLines={1}
                                        >
                                            {title}
                                        </Text>
                                    )
                                }
                            </Pressable>
                        );
                    })}
                </View>

                <View style={[styles.side, styles.sideRight]}>
                    {session && (
                        <Pressable
                            ref={avatarRef}
                            onFocus={onItemFocus}
                            onBlur={onItemBlur}
                            onPress={() => setProfileOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel={`Perfil de ${session.username}`}
                            style={styles.avatarButton}
                        >
                            {({ focused }) => (
                                <View style={[styles.avatar, focused && styles.avatarFocused]}>
                                    <Text style={styles.avatarText}>{session.username.slice(0, 1).toUpperCase()}</Text>
                                </View>
                            )}
                        </Pressable>
                    )}
                </View>
            </TVFocusGuideView>

            {session && (
                <ProfilePopover
                    visible={profileOpen}
                    onClose={closeProfile}
                    username={session.username}
                    onChangeServer={() => chooseProfile(changeServer)}
                    onLogout={() => chooseProfile(logout)}
                />
            )}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    // Encima del contenido (no le quita espacio): cada pantalla deja su hueco arriba.
    menu: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: TV_TOP_MENU_HEIGHT,
        zIndex: 10,
    },
    bar: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        // Margen de seguridad (overscan) más el de las filas.
        paddingHorizontal: TV_SAFE_X + 12,
    },
    side: {
        flex: 1,
    },
    sideRight: {
        alignItems: 'flex-end',
    },
    items: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    // Sin bordes ni línea: el foco se marca con un fondo blanco redondeado y el
    // texto en negro (V12.7i; antes, fondo gris oscuro).
    item: {
        height: 32,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderRadius: 16,
    },
    itemFocused: {
        backgroundColor: '#fff',
    },
    // V12.7i: algo más pequeño (antes 17).
    label: {
        color: '#a1a1aa',
        fontSize: 15,
        fontWeight: '600',
    },
    labelActive: {
        color: '#fff',
        fontWeight: '700',
    },
    labelFocused: {
        color: '#000',
    },
    avatarButton: {
        borderRadius: 20,
    },
    avatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc2626',
        borderWidth: 2,
        borderColor: 'transparent',
    },
    avatarFocused: {
        borderColor: '#fff',
        transform: [{ scale: 1.1 }],
    },
    avatarText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
});
