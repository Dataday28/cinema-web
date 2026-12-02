import Ionicons from '@expo/vector-icons/Ionicons';
import type { FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BrandHeader } from '../components/BrandHeader';
import { Field } from '../components/Field';
import { FocusButton } from '../components/FocusButton';
import { classifyError } from '../jellyfin/client';
import { login } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    server: FoundServer;
    onLoggedIn: (session: StoredSession) => void;
    onChangeServer: () => void;
    /** Aviso al llegar (p. ej. sesión caducada). */
    notice?: string;
}

/** Inicio de sesión (rediseño V12.6i, como `/login` en la web). */
export function LoginScreen({ server, onLoggedIn, onChangeServer, notice }: Props) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

    const canSubmit = !loading && username.trim() !== '';

    const handleSubmit = async () => {
        if (!canSubmit) return;

        setLoading(true);
        setError(null);

        try {
            onLoggedIn(await login(server.address, username.trim(), password));
        } catch (err) {
            const kind = classifyError(err);

            setError(
                kind === 'unauthorized'
                    ? 'Usuario o contraseña incorrectos.'
                    : kind === 'network'
                      ? 'No se pudo conectar con el servidor. Comprueba que Jellyfin esté encendido.'
                      : 'El servidor respondió con un error. Inténtalo de nuevo.'
            );
            setLoading(false);
        }
    };

    return (
        // Con edge-to-edge Android no encoge la ventana al abrir el teclado: se deja hueco a mano.
        <KeyboardAvoidingView style={styles.screen} behavior="padding">
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <View style={styles.form}>
                    <BrandHeader title="Iniciar sesión" subtitle="Accede a tu biblioteca" />

                    <View style={styles.server}>
                        <View style={styles.serverInfo}>
                            <Text style={styles.serverLabel}>Servidor</Text>
                            <Text style={styles.serverName} numberOfLines={1}>
                                {server.name ?? server.address}
                            </Text>
                        </View>
                        <Pressable
                            onPress={onChangeServer}
                            accessibilityRole="button"
                            accessibilityLabel="Cambiar servidor"
                            style={({ focused, pressed }) => [
                                styles.change,
                                ((SHOW_FOCUS && focused) || pressed) && styles.changeFocused,
                            ]}
                        >
                            <Text style={styles.changeText}>Cambiar</Text>
                        </Pressable>
                    </View>

                    {notice && (
                        <View style={styles.notice} accessibilityLiveRegion="polite">
                            <Ionicons name="time-outline" size={18} color="#fde68a" />
                            <Text style={styles.noticeText}>{notice}</Text>
                        </View>
                    )}

                    <View style={styles.fields}>
                        <View style={styles.field}>
                            <Text style={styles.label}>Usuario</Text>
                            <Field
                                value={username}
                                onChangeText={setUsername}
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete="username"
                                textContentType="username"
                                returnKeyType="next"
                                submitBehavior="submit"
                                onSubmitEditing={() => passwordRef.current?.focus()}
                                hasTVPreferredFocus={Platform.isTV}
                                accessibilityLabel="Usuario"
                            />
                        </View>

                        <View style={styles.field}>
                            <Text style={styles.label}>Contraseña</Text>
                            <View>
                                <Field
                                    ref={passwordRef}
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry={!showPassword}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    autoComplete="password"
                                    textContentType="password"
                                    returnKeyType="go"
                                    onSubmitEditing={() => void handleSubmit()}
                                    accessibilityLabel="Contraseña"
                                    style={styles.passwordInput}
                                />
                                <Pressable
                                    onPress={() => setShowPassword((value) => !value)}
                                    accessibilityRole="button"
                                    accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                    style={({ focused, pressed }) => [
                                        styles.eye,
                                        ((SHOW_FOCUS && focused) || pressed) && styles.eyeFocused,
                                    ]}
                                >
                                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#a1a1aa" />
                                </Pressable>
                            </View>
                        </View>
                    </View>

                    {error && (
                        <Text style={styles.error} accessibilityLiveRegion="polite">
                            {error}
                        </Text>
                    )}

                    <FocusButton
                        label="Iniciar sesión"
                        variant="primary"
                        onPress={() => void handleSubmit()}
                        disabled={!canSubmit}
                        loading={loading}
                    />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#000',
    },
    container: {
        flexGrow: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    form: {
        width: '100%',
        maxWidth: 420,
        gap: 20,
    },
    server: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingLeft: 16,
        paddingRight: 6,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    serverInfo: {
        flex: 1,
    },
    serverLabel: {
        color: '#71717a',
        fontSize: tvFont(12),
    },
    serverName: {
        color: '#fff',
        fontSize: tvFont(15),
        fontWeight: '600',
    },
    change: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    changeFocused: {
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    changeText: {
        color: '#7dd3fc',
        fontSize: tvFont(14),
        fontWeight: '700',
    },
    notice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(251,191,36,0.3)',
        backgroundColor: 'rgba(251,191,36,0.1)',
    },
    noticeText: {
        flex: 1,
        color: '#fde68a',
        fontSize: tvFont(14),
    },
    fields: {
        gap: 14,
    },
    field: {
        gap: 6,
    },
    label: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
    passwordInput: {
        paddingRight: 52,
    },
    eye: {
        position: 'absolute',
        right: 4,
        top: 0,
        bottom: 0,
        width: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    eyeFocused: {
        borderColor: '#fff',
    },
    error: {
        color: '#f87171',
        fontSize: tvFont(14),
    },
});
