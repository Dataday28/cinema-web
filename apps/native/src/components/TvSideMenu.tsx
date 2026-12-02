import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TVFocusGuideView } from 'react-native';

import { TV_MENU_WIDTH, tvFont } from '../theme/tv';

type IconName = ComponentProps<typeof Ionicons>['name'];

export interface TvMenuIcons {
    active: IconName;
    inactive: IconName;
}

interface Props extends BottomTabBarProps {
    icons: Record<string, TvMenuIcons>;
}

/**
 * Menú lateral de la TV (V12.5b) en lugar de las pestañas inferiores del
 * móvil. Se entra con izquierda desde el contenido; Aceptar cambia de
 * sección. Recuerda el último elemento enfocado (`autoFocus`), así que al
 * entrar el foco cae en la sección actual.
 */
export function TvSideMenu({ state, descriptors, emitter, navigateToTab, icons }: Props) {
    return (
        <TVFocusGuideView autoFocus style={styles.menu}>
            {state.routes.map((route, index) => {
                const active = index === state.index;
                const title = descriptors[route.key]?.options.title ?? route.name;
                const icon = icons[route.name];

                const onPress = () => {
                    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });

                    if (!active && !event.defaultPrevented) navigateToTab(route.key);
                };

                return (
                    <Pressable
                        key={route.key}
                        onPress={onPress}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={title}
                        style={({ focused }) => [styles.item, active && styles.itemActive, focused && styles.itemFocused]}
                    >
                        {({ focused }) => (
                            <>
                                {icon && (
                                    <Ionicons
                                        name={active ? icon.active : icon.inactive}
                                        size={26}
                                        color={focused ? '#000' : active ? '#fff' : '#a1a1aa'}
                                    />
                                )}
                                <Text
                                    style={[styles.label, active && styles.labelActive, focused && styles.labelFocused]}
                                    numberOfLines={1}
                                >
                                    {title}
                                </Text>
                            </>
                        )}
                    </Pressable>
                );
            })}
        </TVFocusGuideView>
    );
}

const styles = StyleSheet.create({
    menu: {
        // Margen extra a la izquierda por si la tele recorta los bordes (V12.5c).
        width: TV_MENU_WIDTH,
        paddingVertical: 32,
        paddingLeft: 24,
        paddingRight: 12,
        gap: 8,
        backgroundColor: '#09090b',
        borderRightWidth: 1,
        borderRightColor: '#27272a',
    },
    item: {
        alignItems: 'center',
        gap: 4,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 3,
        borderColor: 'transparent',
    },
    itemActive: {
        backgroundColor: '#27272a',
    },
    itemFocused: {
        backgroundColor: '#fff',
        borderColor: '#38bdf8',
    },
    label: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
        fontWeight: '600',
    },
    labelActive: {
        color: '#fff',
    },
    labelFocused: {
        color: '#000',
    },
});
