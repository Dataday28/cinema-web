package expo.modules.devicecodecs

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Capacidades de reproducción del dispositivo (V12.4): qué decodifica de
 * verdad (MediaCodecList) y qué audio puede enviar sin convertir a la TV o al
 * receptor (passthrough). Con esto la app arma el perfil que envía a Jellyfin
 * para reproducir en directo lo posible y convertir solo lo necesario.
 */
class DeviceCodecsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DeviceCodecs")

    AsyncFunction("getCapabilitiesAsync") {
      return@AsyncFunction getCapabilities()
    }
  }

  private fun getCapabilities(): Map<String, Any> {
    val decoders = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.filter { !it.isEncoder }

    val mimeTypes = decoders
      .flatMap { info -> info.supportedTypes.map { it.lowercase() } }
      .toSortedSet()
      .toList()

    val maxVideo = mutableMapOf<String, Map<String, Int>>()

    for ((name, mime) in listOf("h264" to "video/avc", "hevc" to "video/hevc", "vp9" to "video/x-vnd.on2.vp9", "av1" to "video/av01")) {
      var width = 0
      var height = 0

      for (info in decoders) {
        if (info.supportedTypes.none { it.equals(mime, ignoreCase = true) }) continue

        val video = runCatching { info.getCapabilitiesForType(mime).videoCapabilities }.getOrNull() ?: continue

        width = maxOf(width, video.supportedWidths.upper)
        height = maxOf(height, video.supportedHeights.upper)
      }

      if (width > 0 && height > 0) maxVideo[name] = mapOf("width" to width, "height" to height)
    }

    val hevcMain10 = decoders.any { info ->
      info.supportedTypes.any { it.equals("video/hevc", ignoreCase = true) } &&
        runCatching {
          info.getCapabilitiesForType("video/hevc").profileLevels.any {
            it.profile == MediaCodecInfo.CodecProfileLevel.HEVCProfileMain10
          }
        }.getOrDefault(false)
    }

    return mapOf(
      "decoders" to mimeTypes,
      "maxVideo" to maxVideo,
      "hevcMain10" to hevcMain10,
      "passthrough" to getPassthroughFormats(),
      "sdkInt" to Build.VERSION.SDK_INT,
    )
  }

  /** Formatos de audio que la salida (HDMI, barra de sonido) acepta sin convertir. */
  private fun getPassthroughFormats(): List<String> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return emptyList()

    val attributes = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
      .build()

    val encodings = listOf(
      "ac3" to AudioFormat.ENCODING_AC3,
      "eac3" to AudioFormat.ENCODING_E_AC3,
      "eac3-joc" to AudioFormat.ENCODING_E_AC3_JOC,
      "dts" to AudioFormat.ENCODING_DTS,
      "dtshd" to AudioFormat.ENCODING_DTS_HD,
      "truehd" to AudioFormat.ENCODING_DOLBY_TRUEHD,
    )

    return encodings.filter { (_, encoding) ->
      runCatching {
        val format = AudioFormat.Builder()
          .setEncoding(encoding)
          .setSampleRate(48000)
          .setChannelMask(AudioFormat.CHANNEL_OUT_5POINT1)
          .build()

        @Suppress("DEPRECATION")
        AudioTrack.isDirectPlaybackSupported(format, attributes)
      }.getOrDefault(false)
    }.map { it.first }
  }
}
