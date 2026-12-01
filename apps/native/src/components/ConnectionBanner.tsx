import { StyleSheet, Text, View } from 'react-native';

import { FocusButton } from './FocusButton';
import { tvFont } from '../theme/tv';

interface Props {
    checking: boolean;
    onRetry: () => void;
    onChangeServer: () => void;
}

/** Aviso fijo arriba cuando el servidor no responde (como el banner de la web, V6.3). */
export function ConnectionBanner({ checking, onRetry, onChangeServer }: Props) {
    return (
        <View style={styles.banner} accessibilityRole="alert">
            <Text style={styles.text}>
                {checking ? 'Comprobando la conexión…' : 'Sin conexión con el servidor de Jellyfin.'}
            </Text>
            <View style={styles.actions}>
                <FocusButton label="Reintentar ahora" onPress={onRetry} loading={checking} />
                <FocusButton label="Cambiar servidor" onPress={onChangeServer} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    banner: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        backgroundColor: '#7f1d1d',
        paddingHorizontal: 24,
        paddingVertical: 10,
    },
    text: {
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '600',
        flexShrink: 1,
    },
    actions: {
        flexDirection: 'row',
        gap: 8,
    },
});
