import { useRequiredSession } from '../../context/AppSession';
import { useRefreshOnFocus } from '../../hooks/useRefreshOnFocus';
import { MyListScreen } from '../../screens/MyListScreen';

export default function MyListRoute() {
    const session = useRequiredSession();
    const refreshKey = useRefreshOnFocus();

    if (!session) return null;

    return <MyListScreen session={session} refreshKey={refreshKey} />;
}