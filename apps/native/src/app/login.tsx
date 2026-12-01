import { useAppSession } from '../context/AppSession';
import { LoginScreen } from '../screens/LoginScreen';

export default function LoginRoute() {
    const { server, loginNotice, completeLogin, changeServer } = useAppSession();

    // El layout raíz solo muestra el login con un servidor activo.
    if (!server) return null;

    return (
        <LoginScreen
            server={server}
            notice={loginNotice}
            onLoggedIn={completeLogin}
            onChangeServer={changeServer}
        />
    );
}
