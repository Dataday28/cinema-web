import type { FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Field } from '../components/Field';
import { FocusButton } from '../components/FocusButton';
import { classifyError } from '../jellyfin/client';
import { login } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { tvFont } from '../theme/tv';

interface Props {
    server: FoundServer;
    onLoggedIn: (session: StoredSession) => void;
    onChangeServer: () => void;
    /** Aviso al llegar (p. ej. sesión caducada). */
    notice?: string;
}

export function LoginScreen({ server, onLoggedIn, onChangeServer, notice }: Props) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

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
        <View style={styles.container}>
            <View style={styles.form}>
                <Text style={styles.title}>Jellyfin Cinema</Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                    {server.name ?? server.address}
                    {server.name ? ` · ${server.address}` : ''}
                </Text>

                {notice && <Text style={styles.notice}>{notice}</Text>}

                <Text style={styles.label}>Usuario</Text>
                <Field
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    hasTVPreferredFocus={Platform.isTV}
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

                <FocusButton
                    label="Iniciar sesión"
                    variant="primary"
                    onPress={() => void handleSubmit()}
                    disabled={!canSubmit}
                    loading={loading}
                    style={styles.submit}
                />

                <FocusButton label="Cambiar servidor" onPress={onChangeServer} />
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
    notice: {
        color: '#fde68a',
        fontSize: tvFont(14),
        textAlign: 'center',
        marginBottom: 8,
    },
    label: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
        marginTop: 8,
    },
    error: {
        color: '#f87171',
        fontSize: tvFont(14),
        marginTop: 8,
    },
    submit: {
        marginTop: 20,
    },
});
