import { useState } from 'react';
import {
    ActivityIndicator,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    type TextInputProps,
    View,
} from 'react-native';

import { classifyError, normalizeServerUrl } from '../jellyfin/client';
import { login } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';

interface Props {
    onLoggedIn: (session: StoredSession) => void;
}

/**
 * En el emulador, el PC es 10.0.2.2. En un dispositivo real hay que escribir
 * la IP del PC en la red local (p. ej. 192.168.1.50:8096).
 */
const DEV_DEFAULT_SERVER = __DEV__ ? 'http://10.0.2.2:8096' : '';

/** Campo con borde visible al enfocarlo (con el mando no hay otra pista de dónde está el foco). */
function Field(props: TextInputProps) {
    const [focused, setFocused] = useState(false);

    return (
        <TextInput
            placeholderTextColor="#71717a"
            {...props}
            onFocus={(event) => {
                setFocused(true);
                props.onFocus?.(event);
            }}
            onBlur={(event) => {
                setFocused(false);
                props.onBlur?.(event);
            }}
            style={[styles.input, focused && styles.inputFocused]}
        />
    );
}

export function LoginScreen({ onLoggedIn }: Props) {
    const [server, setServer] = useState(DEV_DEFAULT_SERVER);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const canSubmit = !loading && server.trim() !== '' && username.trim() !== '';

    const handleSubmit = async () => {
        if (!canSubmit) return;

        setLoading(true);
        setError(null);

        try {
            const session = await login(normalizeServerUrl(server), username.trim(), password);

            onLoggedIn(session);
        } catch (err) {
            const kind = classifyError(err);

            setError(
                kind === 'unauthorized'
                    ? 'Usuario o contraseña incorrectos.'
                    : kind === 'network'
                      ? 'No se pudo conectar con el servidor. Revisa la dirección y que Jellyfin esté encendido.'
                      : 'El servidor respondió con un error. Inténtalo de nuevo.'
            );
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.form}>
                <Text style={styles.title}>Jellyfin Cinema</Text>
                <Text style={styles.subtitle}>Conéctate a tu servidor</Text>

                <Text style={styles.label}>Servidor</Text>
                <Field
                    value={server}
                    onChangeText={setServer}
                    placeholder="http://192.168.1.50:8096"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    hasTVPreferredFocus={Platform.isTV}
                />

                <Text style={styles.label}>Usuario</Text>
                <Field
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                />

                <Text style={styles.label}>Contraseña</Text>
                <Field
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="password"
                    onSubmitEditing={() => void handleSubmit()}
                />

                {error && <Text style={styles.error}>{error}</Text>}

                <Pressable
                    onPress={() => void handleSubmit()}
                    disabled={!canSubmit}
                    style={({ focused, pressed }) => [
                        styles.button,
                        !canSubmit && styles.buttonDisabled,
                        (focused || pressed) && styles.buttonFocused,
                    ]}
                >
                    {loading ? (
                        <ActivityIndicator color="#000" />
                    ) : (
                        <Text style={styles.buttonText}>Iniciar sesión</Text>
                    )}
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    form: {
        width: '100%',
        maxWidth: 420,
        gap: 8,
    },
    title: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '700',
        textAlign: 'center',
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: 15,
        textAlign: 'center',
        marginBottom: 16,
    },
    label: {
        color: '#d4d4d8',
        fontSize: 14,
        marginTop: 8,
    },
    input: {
        backgroundColor: '#18181b',
        borderColor: '#3f3f46',
        borderWidth: 1,
        borderRadius: 8,
        color: '#fff',
        fontSize: 16,
        paddingHorizontal: 14,
        paddingVertical: 10,
    },
    inputFocused: {
        borderColor: '#fff',
        borderWidth: 2,
    },
    error: {
        color: '#f87171',
        fontSize: 14,
        marginTop: 8,
    },
    button: {
        backgroundColor: '#fff',
        borderRadius: 8,
        borderWidth: 3,
        borderColor: 'transparent',
        alignItems: 'center',
        marginTop: 20,
        paddingVertical: 12,
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonFocused: {
        borderColor: '#38bdf8',
    },
    buttonText: {
        color: '#000',
        fontSize: 16,
        fontWeight: '700',
    },
});
