import Ionicons from '@expo/vector-icons/Ionicons';
import type { FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import {
    ActivityIndicator,
    Alert,
    BackHandler,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TVFocusGuideView,
    View,
} from 'react-native';

import { BrandHeader } from '../components/BrandHeader';
import { Field } from '../components/Field';
import { FocusButton } from '../components/FocusButton';
import { classifyError } from '../jellyfin/client';
import { getUserImageUrl, login, logout, resumeProfile } from '../jellyfin/library';
import {
    clearProfileToken,
    getServerProfiles,
    removeProfile,
    type SavedProfile,
    type StoredSession,
} from '../jellyfin/session';
import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    server: FoundServer;
    onLoggedIn: (session: StoredSession) => void;
    onChangeServer: () => void;
    /** Aviso al llegar (p. ej. sesión caducada). */
    notice?: string;
}

/**
 * Inicio de sesión (rediseño V12.6i, como `/login` en la web). Perfiles
 * (V12.7f5), como la app de Jellyfin para TV: quien ya entró en este servidor
 * aparece como perfil y al pulsarlo se entra sin contraseña (si su sesión
 * caducó, se pide solo la contraseña). "Otro usuario" abre el formulario.
 */
export function LoginScreen({ server, onLoggedIn, onChangeServer, notice }: Props) {
    const [profiles, setProfiles] = useState<SavedProfile[]>(() => getServerProfiles(server.address));
    const [showForm, setShowForm] = useState(() => getServerProfiles(server.address).length === 0);
    // Perfil que se está comprobando (círculo de carga en su foto).
    const [enteringId, setEnteringId] = useState<string | null>(null);
    // Aviso sobre el formulario (p. ej. "Escribe la contraseña de …").
    const [formHint, setFormHint] = useState<string | null>(null);
    const [focusTarget, setFocusTarget] = useState<'username' | 'password'>('username');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
    // TV (V12.7f4): `hasTVPreferredFocus` no funciona en los campos de texto y la
    // pantalla quedaba sin foco (el primer "abajo" iba a "Cambiar"). Usuario va
    // dentro de un `TVFocusGuideView autoFocus`: al pedirle el foco se lo pasa al
    // campo con el foco nativo, sin abrir el teclado. (Sus tipos no incluyen `ref`,
    // aunque lo reenvía a la vista nativa.)
    const usernameGuide = useRef<View>(null);
    const usernameGuideRef = { ref: usernameGuide } as object;
    const passwordGuide = useRef<View>(null);
    const passwordGuideRef = { ref: passwordGuide } as object;

    useEffect(() => {
        if (!Platform.isTV || !showForm) return;

        const guide = focusTarget === 'password' ? passwordGuide : usernameGuide;
        const timer = setTimeout(() => {
            (guide.current as unknown as { requestTVFocus?: () => void } | null)?.requestTVFocus?.();
        }, 300);

        return () => clearTimeout(timer);
    }, [showForm, focusTarget]);

    // Atrás en el formulario (habiendo perfiles): vuelve a los perfiles.
    const canGoBackToProfiles = showForm && profiles.length > 0;

    useEffect(() => {
        if (!canGoBackToProfiles) return;

        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            setShowForm(false);
            setError(null);
            return true;
        });

        return () => subscription.remove();
    }, [canGoBackToProfiles]);

    const openForm = (preset?: { username: string; hint: string }) => {
        setUsername(preset?.username ?? '');
        setPassword('');
        setError(null);
        setFormHint(preset?.hint ?? null);
        setFocusTarget(preset ? 'password' : 'username');
        setShowForm(true);
        // Móvil: con el usuario ya puesto, el teclado se abre en la contraseña.
        if (preset && !Platform.isTV) setTimeout(() => passwordRef.current?.focus(), 150);
    };

    const enterProfile = async (profile: SavedProfile) => {
        if (enteringId) return;

        setError(null);

        if (!profile.accessToken) {
            openForm({ username: profile.username, hint: `Escribe la contraseña de ${profile.username}.` });
            return;
        }

        setEnteringId(profile.userId);

        try {
            onLoggedIn(await resumeProfile(profile));
        } catch (err) {
            setEnteringId(null);

            const kind = classifyError(err);

            if (kind === 'unauthorized') {
                clearProfileToken(server.address, profile.userId);
                setProfiles(getServerProfiles(server.address));
                openForm({
                    username: profile.username,
                    hint: `La sesión de ${profile.username} caducó. Escribe su contraseña.`,
                });
            } else {
                setError(
                    kind === 'network'
                        ? 'No se pudo conectar con el servidor. Comprueba que Jellyfin esté encendido.'
                        : 'El servidor respondió con un error. Inténtalo de nuevo.'
                );
            }
        }
    };

    const confirmRemove = (profile: SavedProfile) => {
        Alert.alert(
            'Quitar perfil',
            `¿Quitar a ${profile.username} de esta lista? Para volver a entrar tendrá que escribir su contraseña.`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Quitar',
                    style: 'destructive',
                    onPress: () => {
                        // Se invalida su sesión en el servidor (si falla, se quita igual).
                        if (profile.accessToken) {
                            logout({
                                serverUrl: profile.serverUrl,
                                accessToken: profile.accessToken,
                                userId: profile.userId,
                                username: profile.username,
                            }).catch(() => {});
                        }

                        removeProfile(server.address, profile.userId);

                        const next = getServerProfiles(server.address);

                        setProfiles(next);
                        if (next.length === 0) openForm();
                    },
                },
            ]
        );
    };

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
                    <BrandHeader
                        title={showForm ? 'Iniciar sesión' : '¿Quién está viendo?'}
                        subtitle={showForm ? 'Accede a tu biblioteca' : 'Elige tu perfil'}
                    />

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

                    {showForm ? (
                        <>
                            {formHint && <Text style={styles.formHint}>{formHint}</Text>}

                        <View style={styles.fields}>
                            <View style={styles.field}>
                                <Text style={styles.label}>Usuario</Text>
                                <TVFocusGuideView autoFocus {...usernameGuideRef}>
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
                                        accessibilityLabel="Usuario"
                                    />
                                </TVFocusGuideView>
                            </View>

                            <View style={styles.field}>
                                <Text style={styles.label}>Contraseña</Text>
                                <TVFocusGuideView autoFocus {...passwordGuideRef}>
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
                                </TVFocusGuideView>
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

                            {profiles.length > 0 && (
                                <Pressable
                                    onPress={() => {
                                        setShowForm(false);
                                        setError(null);
                                    }}
                                    accessibilityRole="button"
                                    style={({ focused, pressed }) => [
                                        styles.back,
                                        ((SHOW_FOCUS && focused) || pressed) && styles.changeFocused,
                                    ]}
                                >
                                    <Ionicons name="arrow-back" size={18} color="#d4d4d8" />
                                    <Text style={styles.backText}>Volver a los perfiles</Text>
                                </Pressable>
                            )}
                        </>
                    ) : (
                        <View style={styles.profilesSection}>
                            <View style={styles.profiles}>
                                {profiles.map((profile, index) => (
                                    <ProfileTile
                                        key={profile.userId}
                                        name={profile.username}
                                        imageUrl={getUserImageUrl(server.address, profile.userId)}
                                        preferFocus={index === 0}
                                        loading={enteringId === profile.userId}
                                        onPress={() => void enterProfile(profile)}
                                        onLongPress={() => confirmRemove(profile)}
                                    />
                                ))}
                                <ProfileTile name="Otro usuario" icon="person-add-outline" onPress={() => openForm()} />
                            </View>

                            {error && (
                                <Text style={styles.error} accessibilityLiveRegion="polite">
                                    {error}
                                </Text>
                            )}

                            <Text style={styles.profilesHint}>Mantén pulsado un perfil para quitarlo.</Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

/** Perfil: foto redonda (o inicial, o icono) con el nombre debajo; con el foco, borde blanco. */
function ProfileTile({
    name,
    imageUrl,
    icon,
    preferFocus = false,
    loading = false,
    onPress,
    onLongPress,
}: {
    name: string;
    imageUrl?: string;
    icon?: ComponentProps<typeof Ionicons>['name'];
    preferFocus?: boolean;
    loading?: boolean;
    onPress: () => void;
    onLongPress?: () => void;
}) {
    const [focused, setFocused] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);

    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            hasTVPreferredFocus={Platform.isTV && preferFocus}
            accessibilityRole="button"
            accessibilityLabel={name}
            style={({ pressed }) => [styles.profile, pressed && styles.profilePressed]}
        >
            <View style={[styles.avatar, SHOW_FOCUS && focused && styles.avatarFocused]}>
                {icon ? (
                    <Ionicons name={icon} size={30} color="#d4d4d8" />
                ) : imageUrl && !imageFailed ? (
                    <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} onError={() => setImageFailed(true)} />
                ) : (
                    <Text style={styles.initial}>{name.charAt(0).toUpperCase()}</Text>
                )}
                {loading && (
                    <View style={styles.avatarLoading}>
                        <ActivityIndicator color="#fff" />
                    </View>
                )}
            </View>
            <Text style={[styles.profileName, SHOW_FOCUS && focused && styles.profileNameFocused]} numberOfLines={1}>
                {name}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    profilesSection: {
        gap: 16,
        alignItems: 'center',
    },
    profiles: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 20,
    },
    profile: {
        width: 108,
        alignItems: 'center',
        gap: 8,
    },
    profilePressed: {
        opacity: 0.7,
    },
    avatar: {
        width: 72,
        height: 72,
        borderRadius: 36,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#3f3f46',
        borderWidth: 3,
        borderColor: 'transparent',
    },
    avatarFocused: {
        borderColor: '#fff',
        transform: [{ scale: 1.08 }],
    },
    avatarLoading: {
        ...StyleSheet.absoluteFill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    initial: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '700',
    },
    profileName: {
        color: '#a1a1aa',
        fontSize: tvFont(14),
        textAlign: 'center',
    },
    profileNameFocused: {
        color: '#fff',
        fontWeight: '700',
    },
    profilesHint: {
        color: '#71717a',
        fontSize: tvFont(12),
        textAlign: 'center',
    },
    formHint: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
    },
    back: {
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    backText: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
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
