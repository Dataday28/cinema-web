import { useRequiredSession } from '../../context/AppSession';
import { LibraryScreen } from '../../screens/LibraryScreen';

export default function MoviesRoute() {
    const session = useRequiredSession();

    if (!session) return null;

    return <LibraryScreen kind="movie" session={session} />;
}