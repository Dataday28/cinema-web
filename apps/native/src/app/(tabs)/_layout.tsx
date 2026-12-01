import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, useFocusEffect, usePathname } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { BackHandler, Platform, type ColorValue } from 'react-native';

import { ExitDialog } from '../../components/ExitDialog';
import { TvSideMenu, type TvMenuIcons } from '../../components/TvSideMenu';
import { TV_SAFE_RIGHT } from '../../theme/tv';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Iconos de cada sección: relleno en la activa y de contorno en las demás. */
const ICONS: Record<string, TvMenuIcons> = {
    index: { active: 'home', inactive: 'home-outline' },
    movies: { active: 'film', inactive: 'film-outline' },
    series: { active: 'tv', inactive: 'tv-outline' },
    'my-list': { active: 'bookmark', inactive: 'bookmark-outline' },
    search: { active: 'search', inactive: 'search-outline' },
};

function tabIcon(name: string) {
    const { active, inactive }: { active: IconName; inactive: IconName } = ICONS[name];

    return function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
        // Los colores de las pestañas (tabBar*TintColor) son cadenas.
        return <Ionicons name={focused ? active : inactive} color={typeof color === 'string' ? color : undefined} size={size} />;
    };
}

/**
 * Pestañas inferiores en el móvil (decisión del usuario, V12.3) y menú
 * lateral en la TV (V12.5b). En la TV, Atrás en Inicio pide confirmación
 * antes de salir (como la web, V10.1); desde otra sección vuelve a Inicio.
 */
export default function TabsLayout() {
    const pathname = usePathname();
    const [confirmExit, setConfirmExit] = useState(false);

    useFocusEffect(
        useCallback(() => {
            if (!Platform.isTV || pathname !== '/') return;

            const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
                setConfirmExit(true);
                return true;
            });

            return () => subscription.remove();
        }, [pathname])
    );

    return (
        <>
            <Tabs
                tabBar={Platform.isTV ? (props) => <TvSideMenu {...props} icons={ICONS} /> : undefined}
                screenOptions={{
                    headerShown: false,
                    tabBarPosition: Platform.isTV ? 'left' : 'bottom',
                    tabBarActiveTintColor: '#fff',
                    tabBarInactiveTintColor: '#71717a',
                    tabBarStyle: { backgroundColor: '#09090b', borderTopColor: '#27272a' },
                    // TV: margen derecho de seguridad (overscan), V12.5c.
                    sceneStyle: { backgroundColor: '#000', paddingRight: TV_SAFE_RIGHT },
                }}
            >
                <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: tabIcon('index') }} />
                <Tabs.Screen name="movies" options={{ title: 'Películas', tabBarIcon: tabIcon('movies') }} />
                <Tabs.Screen name="series" options={{ title: 'Series', tabBarIcon: tabIcon('series') }} />
                <Tabs.Screen name="my-list" options={{ title: 'Mi lista', tabBarIcon: tabIcon('my-list') }} />
                <Tabs.Screen name="search" options={{ title: 'Buscar', tabBarIcon: tabIcon('search') }} />
            </Tabs>

            {Platform.isTV && (
                <ExitDialog
                    visible={confirmExit}
                    onStay={() => setConfirmExit(false)}
                    onExit={() => {
                        setConfirmExit(false);
                        BackHandler.exitApp();
                    }}
                />
            )}
        </>
    );
}
