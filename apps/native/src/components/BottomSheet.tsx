import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
    visible: boolean;
    onClose: () => void;
    /** Título pequeño encima de las opciones. */
    title?: string;
    children: ReactNode;
}

/** Desplazamiento inicial del panel al abrirse (sube desde abajo). */
const SLIDE_FROM = 320;

/**
 * Panel inferior del móvil (V12.6e): fondo oscurecido que se cierra al tocarlo
 * (o con "atrás") y panel que sube desde abajo. Lo usan el menú de perfil y los
 * filtros de Películas/Series. Ocupa como mucho el 75 % de la pantalla; el
 * contenido largo debe ir en un `ScrollView`.
 */
export function BottomSheet({ visible, onClose, title, children }: Props) {
    const insets = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const slide = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!visible) return;

        slide.setValue(0);
        Animated.timing(slide, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [visible, slide]);

    const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [SLIDE_FROM, 0] });

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.root}>
                <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
                <Animated.View
                    style={[
                        styles.sheet,
                        { maxHeight: height * 0.75, paddingBottom: 16 + insets.bottom, transform: [{ translateY }] },
                    ]}
                >
                    <View style={styles.handle} />
                    {title !== undefined && <Text style={styles.title}>{title}</Text>}
                    {children}
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    sheet: {
        paddingTop: 10,
        paddingHorizontal: 16,
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        backgroundColor: '#18181b',
    },
    handle: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        marginBottom: 12,
        backgroundColor: '#52525b',
    },
    title: {
        color: '#a1a1aa',
        fontSize: 14,
        fontWeight: '600',
        paddingHorizontal: 8,
        marginBottom: 4,
    },
});
