import { Modal, StyleSheet, Text, View } from 'react-native';

import { FocusButton } from './FocusButton';

interface Props {
    visible: boolean;
    onStay: () => void;
    onExit: () => void;
}

/**
 * "¿Salir de la app?" en la TV (V12.5b, como la web en V10.1). "Seguir aquí"
 * tiene el foco; Atrás otra vez sale.
 */
export function ExitDialog({ visible, onStay, onExit }: Props) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onExit}>
            <View style={styles.backdrop}>
                <View style={styles.box} accessibilityRole="alert">
                    <Text style={styles.title}>¿Salir de la app?</Text>
                    <Text style={styles.description}>Pulsa Atrás otra vez o elige Salir.</Text>

                    <View style={styles.actions}>
                        <FocusButton label="Seguir aquí" variant="primary" onPress={onStay} hasTVPreferredFocus />
                        <FocusButton label="Salir" onPress={onExit} />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: 'rgba(0,0,0,0.8)',
    },
    box: {
        width: '100%',
        maxWidth: 420,
        alignItems: 'center',
        gap: 8,
        padding: 28,
        borderRadius: 12,
        backgroundColor: '#181818',
    },
    title: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '700',
    },
    description: {
        color: '#a1a1aa',
        fontSize: 15,
        textAlign: 'center',
    },
    actions: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 20,
    },
});
