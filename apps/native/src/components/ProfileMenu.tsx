import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import {
    BackHandler,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TVFocusGuideView,
    useWindowDimensions,
    View,
} from 'react-native';

import { SHOW_FOCUS, TV_SAFE_X, TV_TOP_MENU_HEIGHT, tvFont } from '../theme/tv';
import { BottomSheet } from './BottomSheet';

interface Props {
    username: string;
    onChangeServer: () => void;
    onLogout: () => void;
}

/**
 * Botón de perfil de Inicio en el móvil (V12.6b), como el menú de usuario de
 * la web: abre un panel inferior con "Cambiar servidor" y "Cerrar sesión" en
 * lugar de dos botones grandes en la cabecera.
 */
export function ProfileMenu({ username, onChangeServer, onLogout }: Props) {
    const [open, setOpen] = useState(false);

    const choose = (action: () => void) => {
        setOpen(false);
        action();
    };

    return (
        <>
            <Pressable
                onPress={() => setOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Perfil de ${username}`}
                hitSlop={8}
                style={({ pressed }) => [styles.avatar, pressed && styles.avatarPressed]}
            >
                <Text style={styles.avatarText}>{username.slice(0, 1).toUpperCase()}</Text>
            </Pressable>

            <ProfileSheet
                visible={open}
                onClose={() => setOpen(false)}
                username={username}
                onChangeServer={() => choose(onChangeServer)}
                onLogout={() => choose(onLogout)}
            />
        </>
    );
}

/**
 * Panel con las opciones del perfil. Lo usan el botón de perfil del móvil y el
 * menú superior de la TV (V12.7b); en la TV el foco empieza en la primera opción.
 */
export function ProfileSheet({
    visible,
    onClose,
    username,
    onChangeServer,
    onLogout,
}: {
    visible: boolean;
    onClose: () => void;
    username: string;
    onChangeServer: () => void;
    onLogout: () => void;
}) {
    return (
        <BottomSheet visible={visible} onClose={onClose} title={username}>
            <MenuOption icon="server-outline" label="Cambiar servidor" onPress={onChangeServer} preferFocus />
            <MenuOption icon="log-out-outline" label="Cerrar sesión" onPress={onLogout} />
        </BottomSheet>
    );
}

/**
 * Menú pequeño del perfil en la TV (V12.7b2), como el de Netflix: aparece bajo
 * la inicial del menú superior con el nombre y las opciones. Atrás lo cierra;
 * el foco empieza en la primera opción y no sale del menú.
 *
 * V12.7f6: se dibuja en la misma ventana (antes era un `Modal`, otra ventana
 * que tardaba en recibir el foco: una flecha pulsada justo al abrirlo movía el
 * foco por la pantalla de detrás y esta se quedaba iluminada).
 */
export function ProfilePopover({
    visible,
    onClose,
    username,
    onChangeServer,
    onLogout,
}: {
    visible: boolean;
    onClose: () => void;
    username: string;
    onChangeServer: () => void;
    onLogout: () => void;
}) {
    const { width, height } = useWindowDimensions();

    useEffect(() => {
        if (!visible) return;

        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            onClose();
            return true;
        });

        return () => subscription.remove();
    }, [visible, onClose]);

    if (!visible) return null;

    return (
        // Ocupa toda la pantalla aunque esté dentro del menú superior.
        <View style={[styles.popoverBackdrop, { width, height }]}>
            <TVFocusGuideView trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.popover}>
                {/* Piquito que señala a la inicial del menú. */}
                <View style={styles.popoverArrow} />
                <View style={styles.popoverHeader}>
                    <View style={styles.popoverAvatar}>
                        <Text style={styles.avatarText}>{username.slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <Text style={styles.popoverName} numberOfLines={1}>
                        {username}
                    </Text>
                </View>
                <View style={styles.popoverDivider} />
                <MenuOption icon="server-outline" label="Cambiar servidor" onPress={onChangeServer} preferFocus compact />
                <MenuOption icon="log-out-outline" label="Cerrar sesión" onPress={onLogout} compact />
            </TVFocusGuideView>
        </View>
    );
}

function MenuOption({
    icon,
    label,
    onPress,
    preferFocus = false,
    compact = false,
}: {
    icon: 'server-outline' | 'log-out-outline';
    label: string;
    onPress: () => void;
    preferFocus?: boolean;
    /** Más pequeña, para el menú del perfil de la TV. */
    compact?: boolean;
}) {
    return (
        <Pressable
            onPress={onPress}
            hasTVPreferredFocus={Platform.isTV && preferFocus}
            accessibilityRole="button"
            style={({ focused, pressed }) => [
                styles.option,
                compact && styles.optionCompact,
                (pressed || (SHOW_FOCUS && focused)) && styles.optionPressed,
            ]}
        >
            <Ionicons name={icon} size={compact ? 18 : 22} color="#fff" />
            <Text style={[styles.optionText, compact && styles.optionTextCompact]}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    avatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc2626',
    },
    avatarPressed: {
        opacity: 0.7,
    },
    avatarText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingHorizontal: 8,
        paddingVertical: 14,
        borderRadius: 10,
    },
    optionPressed: {
        backgroundColor: '#27272a',
    },
    optionText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    optionCompact: {
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 8,
    },
    optionTextCompact: {
        fontSize: tvFont(14),
    },
    popoverBackdrop: {
        position: 'absolute',
        top: 0,
        left: 0,
        backgroundColor: 'rgba(0,0,0,0.35)',
    },
    // Bajo la inicial del menú superior (TvTopMenu), alineado a su derecha.
    popover: {
        position: 'absolute',
        top: TV_TOP_MENU_HEIGHT - 2,
        right: TV_SAFE_X + 6,
        width: 240,
        padding: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
        backgroundColor: 'rgba(24,24,27,0.97)',
    },
    popoverArrow: {
        position: 'absolute',
        top: -6,
        right: 18,
        width: 12,
        height: 12,
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
        backgroundColor: 'rgb(24,24,27)',
        transform: [{ rotate: '45deg' }],
    },
    popoverHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    popoverAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc2626',
    },
    popoverName: {
        flex: 1,
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
    popoverDivider: {
        height: 1,
        marginHorizontal: 6,
        marginBottom: 4,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
});
