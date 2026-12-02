import { useAppSession } from '../context/AppSession';
import { ServerScreen } from '../screens/ServerScreen';

export default function ServerRoute() {
    const { server, selectServer, forgetServer, cancelChangeServer } = useAppSession();

    // Con un servidor abierto se llegó desde "Cambiar servidor": se puede volver.
    return <ServerScreen onSelect={selectServer} onForget={forgetServer} onBack={server ? cancelChangeServer : undefined} />;
}
