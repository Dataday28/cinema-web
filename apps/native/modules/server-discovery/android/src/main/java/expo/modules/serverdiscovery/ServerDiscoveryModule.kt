package expo.modules.serverdiscovery

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.SocketTimeoutException
import java.net.URI

/**
 * Busca servidores de Jellyfin en la red local (V12.7f5), como la app oficial
 * de Jellyfin: envía "Who is JellyfinServer?" por difusión UDP al puerto 7359
 * y recoge las respuestas (JSON con Address, Id y Name) durante un tiempo.
 */
class ServerDiscoveryModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ServerDiscovery")

    AsyncFunction("discoverAsync") { timeoutMs: Int ->
      return@AsyncFunction discover(timeoutMs.coerceIn(500, 10000))
    }
  }

  private fun discover(timeoutMs: Int): List<Map<String, String>> {
    val found = linkedMapOf<String, Map<String, String>>()
    val message = "Who is JellyfinServer?".toByteArray(Charsets.UTF_8)

    DatagramSocket().use { socket ->
      socket.broadcast = true
      socket.soTimeout = 250

      for (address in broadcastAddresses()) {
        runCatching { socket.send(DatagramPacket(message, message.size, address, DISCOVERY_PORT)) }
      }

      val buffer = ByteArray(4096)
      val deadline = System.currentTimeMillis() + timeoutMs

      while (System.currentTimeMillis() < deadline) {
        val packet = DatagramPacket(buffer, buffer.size)

        try {
          socket.receive(packet)
        } catch (_: SocketTimeoutException) {
          continue
        }

        val json = runCatching { JSONObject(String(packet.data, 0, packet.length, Charsets.UTF_8)) }.getOrNull()
          ?: continue
        val announced = json.optString("Address")

        if (announced.isEmpty()) continue

        val address = reachableAddress(announced, packet.address)

        // Un servidor con varias interfaces puede responder más de una vez: se queda la primera.
        val id = json.optString("Id").ifEmpty { address }

        if (!found.containsKey(id)) {
          found[id] = mapOf("id" to id, "address" to address, "name" to json.optString("Name"))
        }
      }
    }

    return found.values.toList()
  }

  /**
   * Si el servidor anuncia una dirección local (127.0.0.1, localhost: pasa
   * cuando la petición le llega a través del propio equipo, como desde el
   * emulador), se usa la IP desde la que respondió.
   */
  private fun reachableAddress(announced: String, sender: InetAddress): String {
    val uri = runCatching { URI(announced) }.getOrNull() ?: return announced
    val host = uri.host ?: return announced

    if (host != "localhost" && !host.startsWith("127.")) return announced

    val port = if (uri.port != -1) ":${uri.port}" else ""

    return "${uri.scheme ?: "http"}://${sender.hostAddress}$port"
  }

  /** Difusión general y la de cada red a la que está conectado el aparato (Wi-Fi, Ethernet). */
  private fun broadcastAddresses(): List<InetAddress> {
    val addresses = mutableListOf(InetAddress.getByName("255.255.255.255"))

    runCatching {
      NetworkInterface.getNetworkInterfaces()?.toList().orEmpty()
        .filter { it.isUp && !it.isLoopback }
        .flatMap { network -> network.interfaceAddresses.mapNotNull { it.broadcast } }
        .forEach { addresses.add(it) }
    }

    return addresses.distinct()
  }

  private companion object {
    const val DISCOVERY_PORT = 7359
  }
}
