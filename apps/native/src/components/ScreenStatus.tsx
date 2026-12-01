import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { FocusButton } from './FocusButton';

type Props =
    | { status: 'loading' }
    | { status: 'error'; message: string; onRetry: () => void }
    | { status: 'empty'; title: string; description?: string };

/** Estados de pantalla comunes: cargando, error con "Reintentar" y vacío (como la web, V5.1). */
export function ScreenStatus(props: Props) {
    if (props.status === 'loading') {
        return <ActivityIndicator size="large" color="#fff" style={styles.box} />;
    }

    if (props.status === 'error') {
        return (
            <View style={styles.box}>
                <Text style={styles.text}>{props.message}</Text>
                <FocusButton label="Reintentar" onPress={props.onRetry} hasTVPreferredFocus />
            </View>
        );
    }

    return (
        <View style={styles.box}>
            <Text style={styles.title}>{props.title}</Text>
            {props.description && <Text style={styles.text}>{props.description}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        alignItems: 'center',
        gap: 12,
        marginTop: 48,
        paddingHorizontal: 24,
    },
    title: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
        textAlign: 'center',
    },
    text: {
        color: '#d4d4d8',
        fontSize: 15,
        textAlign: 'center',
    },
});
