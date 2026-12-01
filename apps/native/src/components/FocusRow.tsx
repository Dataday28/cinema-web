import type { ReactNode } from 'react';
import { Platform, TVFocusGuideView, View, type StyleProp, type ViewStyle } from 'react-native';

interface Props {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
}

/**
 * Fila que recuerda el foco en la TV (V12.5b, como la web en V10.2): al
 * volver a ella con arriba/abajo, el foco va al último elemento elegido de la
 * fila y no al más cercano en pantalla. `TVFocusGuideView` con `autoFocus`
 * guarda el último hijo enfocado (react-native-tvos, Android). En el móvil es
 * una `View` normal.
 */
export function FocusRow({ children, style }: Props) {
    if (!Platform.isTV) return <View style={style}>{children}</View>;

    return (
        <TVFocusGuideView autoFocus style={style}>
            {children}
        </TVFocusGuideView>
    );
}
