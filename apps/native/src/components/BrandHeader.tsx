import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { tvFont } from '../theme/tv';

/** Logo (el triángulo rojo del icono), título y subtítulo de Servidor e Inicio de sesión. */
export function BrandHeader({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <View style={styles.header}>
            <View style={styles.logo} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name="play" size={34} color="#dc2626" style={styles.logoIcon} />
            </View>
            <Text style={styles.title} accessibilityRole="header">
                {title}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        alignItems: 'center',
        gap: 6,
    },
    logo: {
        width: 64,
        height: 64,
        borderRadius: 16,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    // El triángulo pesa a la izquierda: se centra a ojo.
    logoIcon: {
        marginLeft: 4,
    },
    title: {
        color: '#fff',
        fontSize: tvFont(28),
        fontWeight: '700',
        textAlign: 'center',
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: tvFont(15),
        textAlign: 'center',
    },
});
