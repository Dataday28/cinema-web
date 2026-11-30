import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * V12.0 paso 2: comprobar que la app arranca en móvil y TV y que el foco
 * nativo de Android TV se mueve con el mando entre botones.
 */
export default function App() {
    const [pressed, setPressed] = useState<string | null>(null);

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Jellyfin Cinema</Text>
            <Text style={styles.subtitle}>
                Prueba de concepto · {Platform.isTV ? 'Android TV' : 'Móvil'} · React Native{' '}
                {`${Platform.constants.reactNativeVersion.major}.${Platform.constants.reactNativeVersion.minor}`}
            </Text>

            <View style={styles.row}>
                {['Uno', 'Dos', 'Tres'].map((label, index) => (
                    <Pressable
                        key={label}
                        hasTVPreferredFocus={index === 0}
                        onPress={() => setPressed(label)}
                        style={({ focused, pressed: isPressed }) => [
                            styles.button,
                            focused && styles.buttonFocused,
                            isPressed && styles.buttonPressed,
                        ]}
                    >
                        <Text style={styles.buttonText}>{label}</Text>
                    </Pressable>
                ))}
            </View>

            <Text style={styles.subtitle}>
                {pressed ? `Pulsado: ${pressed}` : 'Mueve el foco con las flechas y pulsa OK'}
            </Text>

            <StatusBar style="light" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        padding: 24,
    },
    title: {
        color: '#fff',
        fontSize: 32,
        fontWeight: '700',
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: 16,
        textAlign: 'center',
    },
    row: {
        flexDirection: 'row',
        gap: 16,
    },
    button: {
        backgroundColor: '#27272a',
        borderRadius: 10,
        borderWidth: 3,
        borderColor: 'transparent',
        paddingHorizontal: 28,
        paddingVertical: 14,
    },
    buttonFocused: {
        borderColor: '#fff',
        transform: [{ scale: 1.08 }],
    },
    buttonPressed: {
        backgroundColor: '#3f3f46',
    },
    buttonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
    },
});
