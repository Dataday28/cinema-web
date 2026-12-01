import { useRequiredSession } from '../../context/AppSession';
import { SearchScreen } from '../../screens/SearchScreen';

export default function SearchRoute() {
    const session = useRequiredSession();

    if (!session) return null;

    return <SearchScreen session={session} />;
}