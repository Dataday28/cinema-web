import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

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

            <BottomSheet visible={open} onClose={() => setOpen(false)} title={username}>
                <MenuOption icon="server-outline" label="Cambiar servidor" onPress={() => choose(onChangeServer)} />
                <MenuOption icon="log-out-outline" label="Cerrar sesión" onPress={() => choose(onLogout)} />
            </BottomSheet>
        </>
    );
}

function MenuOption({
    icon,
    label,
    onPress,
}: {
    icon: 'server-outline' | 'log-out-outline';
    label: string;
    onPress: () => void;
}) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
        >
            <Ionicons name={icon} size={22} color="#fff" />
            <Text style={styles.optionText}>{label}</Text>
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
});
