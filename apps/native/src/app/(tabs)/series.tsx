import { useRequiredSession } from '../../context/AppSession';
import { LibraryScreen } from '../../screens/LibraryScreen';

export default function SeriesRoute() {
    const session = useRequiredSession();

    if (!session) return null;

    return <LibraryScreen kind="series" session={session} />;
}