import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

interface Props {
    children?: ReactNode;
    style?: StyleProp<ViewStyle>;
    onFocusCapture?: ViewProps['onFocusCapture'];
    [key: string]: unknown;
}

/**
 * Celda de las listas de la TV (`CellRendererComponent`, V12.7i): mientras una
 * tarjeta suya tiene el foco, se dibuja por encima de las vecinas. Si no, la
 * siguiente tapaba el borde de la tarjeta agrandada y su sombra.
 */
export function RaisedCell({ children, style, onFocusCapture, ...props }: Props) {
    const [raised, setRaised] = useState(false);

    return (
        <View
            {...props}
            // `elevation` y no `zIndex`: con `zIndex` Android reordena las vistas y la
            // tarjeta pierde el foco. La celda no tiene fondo: no dibuja sombra propia.
            style={[style, raised && { elevation: 8 }]}
            collapsable={false}
            onFocusCapture={(event) => {
                setRaised(true);
                onFocusCapture?.(event);
            }}
            onBlurCapture={() => setRaised(false)}
        >
            {children}
        </View>
    );
}
