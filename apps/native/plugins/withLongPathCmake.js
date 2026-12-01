/**
 * Plugin de configuración local (V12.3): en Windows, la compilación C++ de
 * algunas librerías (p. ej. react-native-safe-area-context) genera rutas de
 * más de 260 caracteres. El ninja de CMake 3.22.1 (el que usa Android por
 * defecto) no las admite; el de CMake 3.31+ sí (con las rutas largas de
 * Windows activadas).
 *
 * En cada `expo prebuild` escribe en android/local.properties (no se versiona)
 * `cmake.dir` con el CMake más nuevo (>= 3.31) instalado en el SDK. Si no hay
 * ninguno, no cambia nada y se usa el de por defecto.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const MIN_VERSION = [3, 31];

function parseVersion(name) {
    const parts = name.split('.').map(Number);

    return parts.every(Number.isFinite) ? parts : null;
}

function compare(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const diff = (a[i] ?? 0) - (b[i] ?? 0);

        if (diff !== 0) return diff;
    }

    return 0;
}

function findCmakeDir() {
    const sdk =
        process.env.ANDROID_HOME ||
        process.env.ANDROID_SDK_ROOT ||
        (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'));

    if (!sdk) return null;

    const cmakeRoot = path.join(sdk, 'cmake');

    if (!fs.existsSync(cmakeRoot)) return null;

    const best = fs
        .readdirSync(cmakeRoot)
        .map((name) => ({ name, version: parseVersion(name) }))
        .filter((item) => item.version && compare(item.version, MIN_VERSION) >= 0)
        .sort((a, b) => compare(b.version, a.version))[0];

    return best ? path.join(cmakeRoot, best.name) : null;
}

/** Valor para un archivo .properties (escapa \ y :). */
function escapeProperty(value) {
    return value.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
}

module.exports = function withLongPathCmake(config) {
    return withDangerousMod(config, [
        'android',
        (modConfig) => {
            if (os.platform() !== 'win32') return modConfig;

            const cmakeDir = findCmakeDir();

            if (!cmakeDir) return modConfig;

            const file = path.join(modConfig.modRequest.platformProjectRoot, 'local.properties');
            const lines = fs.existsSync(file)
                ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('cmake.dir='))
                : [];

            lines.push(`cmake.dir=${escapeProperty(cmakeDir)}`);
            fs.writeFileSync(file, `${lines.join('\n')}\n`);

            return modConfig;
        },
    ]);
};
