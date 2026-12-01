import { useAppSession } from '../context/AppSession';
import { ServerScreen } from '../screens/ServerScreen';

export default function ServerRoute() {
    const { selectServer } = useAppSession();

    return <ServerScreen onSelect={selectServer} />;
}
