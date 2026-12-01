import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icono relleno en la pestaña activa y de contorno en las demás. */
function tabIcon(active: IconName, inactive: IconName) {
    return function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
        // Los colores de las pestañas (tabBar*TintColor) son cadenas.
        return <Ionicons name={focused ? active : inactive} color={typeof color === 'string' ? color : undefined} size={size} />;
    };
}

/**
 * Pestañas inferiores del móvil (decisión del usuario, V12.3). En la TV se
 * adaptarán en la V12.5 (menú lateral o superior).
 */
export default function TabsLayout() {
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: '#fff',
                tabBarInactiveTintColor: '#71717a',
                tabBarStyle: { backgroundColor: '#09090b', borderTopColor: '#27272a' },
                sceneStyle: { backgroundColor: '#000' },
            }}
        >
            <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: tabIcon('home', 'home-outline') }} />
            <Tabs.Screen name="movies" options={{ title: 'Películas', tabBarIcon: tabIcon('film', 'film-outline') }} />
            <Tabs.Screen name="series" options={{ title: 'Series', tabBarIcon: tabIcon('tv', 'tv-outline') }} />
            <Tabs.Screen
                name="my-list"
                options={{ title: 'Mi lista', tabBarIcon: tabIcon('bookmark', 'bookmark-outline') }}
            />
            <Tabs.Screen name="search" options={{ title: 'Buscar', tabBarIcon: tabIcon('search', 'search-outline') }} />
        </Tabs>
    );
}
