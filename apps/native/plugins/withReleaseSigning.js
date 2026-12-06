/**
 * Plugin de configuración local (V12.8): firma la APK de distribución
 * (`assembleRelease`) con la clave propia de la app en lugar de la de pruebas.
 *
 * La clave y sus contraseñas no están en el repositorio: se leen de las
 * propiedades de Gradle del usuario (%USERPROFILE%\.gradle\gradle.properties):
 *
 *   JELLYFIN_CINEMA_STORE_FILE=C:/ruta/jellyfin-cinema-release.jks
 *   JELLYFIN_CINEMA_STORE_PASSWORD=...
 *   JELLYFIN_CINEMA_KEY_ALIAS=jellyfin-cinema
 *   JELLYFIN_CINEMA_KEY_PASSWORD=...
 *
 * Sin ellas, la compilación de distribución se detiene con un aviso (no se
 * firma en silencio con la clave de pruebas: no se podría instalar encima).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// V12.8: firma propia (plugins/withReleaseSigning.js)';

const SIGNING_CONFIG = `
        ${MARKER}
        release {
            if (findProperty('JELLYFIN_CINEMA_STORE_FILE')) {
                storeFile file(findProperty('JELLYFIN_CINEMA_STORE_FILE'))
                storePassword findProperty('JELLYFIN_CINEMA_STORE_PASSWORD')
                keyAlias findProperty('JELLYFIN_CINEMA_KEY_ALIAS')
                keyPassword findProperty('JELLYFIN_CINEMA_KEY_PASSWORD')
            }
        }`;

const MISSING_KEY_CHECK = `
${MARKER}
gradle.taskGraph.whenReady { graph ->
    if (graph.allTasks.any { it.name.toLowerCase().contains('release') } && !findProperty('JELLYFIN_CINEMA_STORE_FILE')) {
        throw new GradleException('Falta la clave de firma: define JELLYFIN_CINEMA_STORE_FILE y las demás en ~/.gradle/gradle.properties (ver apps/native/README.md).')
    }
}
`;

module.exports = function withReleaseSigning(config) {
    return withAppBuildGradle(config, (modConfig) => {
        let contents = modConfig.modResults.contents;

        if (contents.includes(MARKER)) return modConfig;

        // Nueva configuración de firma junto a la de pruebas.
        contents = contents.replace(/signingConfigs \{\r?\n/, (match) => `${match}${SIGNING_CONFIG.slice(1)}\n`);

        // El tipo release usa la nueva (el de pruebas sigue con la suya).
        contents = contents.replace(
            /(release \{\r?\n(?:\s*\/\/.*\r?\n)*\s*)signingConfig signingConfigs\.debug/,
            '$1signingConfig signingConfigs.release'
        );

        if (!contents.includes('signingConfig signingConfigs.release')) {
            throw new Error('withReleaseSigning: no se encontró el bloque release de build.gradle');
        }

        modConfig.modResults.contents = contents + MISSING_KEY_CHECK;

        return modConfig;
    });
};
