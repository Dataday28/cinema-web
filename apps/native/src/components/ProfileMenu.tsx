import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
    const insets = useSafeAreaInsets();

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

            <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
                <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Cerrar menú">
                    <Pressable style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]} onPress={() => {}}>
                        <View style={styles.handle} />
                        <Text style={styles.user}>{username}</Text>

                        <MenuOption icon="server-outline" label="Cambiar servidor" onPress={() => choose(onChangeServer)} />
                        <MenuOption icon="log-out-outline" label="Cerrar sesión" onPress={() => choose(onLogout)} />
                    </Pressable>
                </Pressable>
            </Modal>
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
    backdrop: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    sheet: {
        paddingTop: 10,
        paddingHorizontal: 16,
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        backgroundColor: '#18181b',
    },
    handle: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        marginBottom: 12,
        backgroundColor: '#52525b',
    },
    user: {
        color: '#a1a1aa',
        fontSize: 14,
        fontWeight: '600',
        paddingHorizontal: 8,
        marginBottom: 4,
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
