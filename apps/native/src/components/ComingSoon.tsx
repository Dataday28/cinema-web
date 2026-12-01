import { StyleSheet, Text, View } from 'react-native';

/** Pantalla provisional de las secciones que llegan en la V12.3b. */
export function ComingSoon({ title }: { title: string }) {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.text}>Esta sección llega en la próxima versión (V12.3b).</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 24,
    },
    title: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '700',
    },
    text: {
        color: '#a1a1aa',
        fontSize: 14,
        textAlign: 'center',
    },
});
