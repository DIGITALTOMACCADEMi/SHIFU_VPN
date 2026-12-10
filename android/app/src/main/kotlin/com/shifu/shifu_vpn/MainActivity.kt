package com.shifu.shifu_vpn

import android.os.Handler
import android.os.Looper
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * MainActivity - Passerelle native Android pour le mode SlowDNS (dnstt-client).
 *
 * Gère le cycle de vie du binaire natif `libdnstt.so` embarqué dans `jniLibs/` :
 *  - arm64-v8a/libdnstt.so
 *  - armeabi-v7a/libdnstt.so
 *
 * Communique avec Flutter via MethodChannel ("com.shifu.shifu_vpn/slowdns").
 */
class MainActivity : FlutterActivity() {
    companion object {
        private const val SLOWDNS_CHANNEL = "com.shifu.shifu_vpn/slowdns"
        private const val LIB_DNSTT_NAME = "libdnstt.so"
        private const val ALT_DNSTT_NAME = "dnstt-client"
    }

    private var slowDnsChannel: MethodChannel? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newCachedThreadPool()

    @Volatile
    private var dnsttProcess: Process? = null
    private val intentionalStop = AtomicBoolean(false)

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        slowDnsChannel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            SLOWDNS_CHANNEL
        ).also { channel ->
            channel.setMethodCallHandler { call, result ->
                handleSlowDnsMethod(call, result)
            }
        }
    }

    private fun handleSlowDnsMethod(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "startSlowDns" -> {
                val nameserver = call.argument<String>("nameserver")?.trim().orEmpty()
                val pubkey = call.argument<String>("pubkey")?.trim().orEmpty()
                val resolver = call.argument<String>("resolver")?.trim().orEmpty().ifEmpty { "1.1.1.1" }
                val localPort = call.argument<Int>("localPort") ?: 2222

                if (nameserver.isEmpty() || pubkey.isEmpty()) {
                    result.error(
                        "INVALID_ARGS",
                        "Name Server (NS) et Public Key sont requis pour SlowDNS.",
                        null
                    )
                    return
                }

                executor.execute {
                    startDnsttProcess(
                        nameserver = nameserver,
                        pubkey = pubkey,
                        resolver = resolver,
                        localPort = localPort,
                        result = result
                    )
                }
            }

            "stopSlowDns" -> {
                executor.execute {
                    stopDnsttProcess()
                    mainHandler.post { result.success(true) }
                }
            }

            "isSlowDnsRunning" -> {
                val alive = dnsttProcess?.isAlive == true
                result.success(alive)
            }

            "getNativeLibPath" -> {
                result.success(applicationContext.applicationInfo.nativeLibraryDir)
            }

            else -> result.notImplemented()
        }
    }

    /**
     * Localise le binaire dnstt-client extrait par Android dans nativeLibraryDir.
     */
    private fun resolveDnsttBinary(): File? {
        val nativeDir = applicationContext.applicationInfo.nativeLibraryDir
        val candidates = listOf(
            File(nativeDir, LIB_DNSTT_NAME),
            File(nativeDir, ALT_DNSTT_NAME),
            File(filesDir, LIB_DNSTT_NAME),
            File(filesDir, ALT_DNSTT_NAME)
        )
        return candidates.firstOrNull { it.exists() && it.isFile }
    }

    /**
     * Construit les arguments de transport DNS pour talisman/bamsoftware dnstt-client :
     *  - DoH : https://... -> ["-doh", url]
     *  - DoT : tls://...   -> ["-dot", host:port]
     *  - UDP : ip[:port]   -> ["-udp", ip:53] (par défaut 1.1.1.1:53 ou 8.8.8.8:53)
     */
    private fun buildTransportArgs(resolverInput: String): List<String> {
        val clean = resolverInput.trim().ifEmpty { "1.1.1.1" }
        return when {
            clean.startsWith("https://", ignoreCase = true) -> {
                listOf("-doh", clean)
            }
            clean.startsWith("tls://", ignoreCase = true) -> {
                val hostPart = clean.substring(6).trim()
                val formatted = if (hostPart.contains(":")) hostPart else "$hostPart:853"
                listOf("-dot", formatted)
            }
            else -> {
                val formatted = if (clean.contains(":")) clean else "$clean:53"
                listOf("-udp", formatted)
            }
        }
    }

    private fun startDnsttProcess(
        nameserver: String,
        pubkey: String,
        resolver: String,
        localPort: Int,
        result: MethodChannel.Result
    ) {
        stopDnsttProcess()
        intentionalStop.set(false)

        val binary = resolveDnsttBinary()
        if (binary == null) {
            val nativeDir = applicationContext.applicationInfo.nativeLibraryDir
            emitLog("Erreur : binaire $LIB_DNSTT_NAME introuvable dans $nativeDir")
            mainHandler.post {
                result.error(
                    "BINARY_NOT_FOUND",
                    "Binaire $LIB_DNSTT_NAME introuvable dans jniLibs ($nativeDir).",
                    null
                )
            }
            return
        }

        try {
            if (!binary.canExecute()) {
                binary.setExecutable(true, false)
            }
        } catch (_: Exception) {
            // Sur Android 10+, les fichiers de nativeLibraryDir ont déjà le flag +x.
        }

        val localAddr = "127.0.0.1:$localPort"
        val command = mutableListOf(binary.absolutePath).apply {
            addAll(buildTransportArgs(resolver))
            add("-pubkey")
            add(pubkey)
            add(nameserver)
            add(localAddr)
        }

        emitLog("Lancement dnstt-client -> NS=$nameserver | Resolver=$resolver | Local=$localAddr")

        val recentErrors = StringBuilder()
        val process: Process
        try {
            val pb = ProcessBuilder(command)
            pb.redirectErrorStream(true)
            pb.directory(filesDir)
            process = pb.start()
            dnsttProcess = process
        } catch (e: Exception) {
            emitLog("Erreur démarrage dnstt-client : ${e.message}")
            mainHandler.post {
                result.error(
                    "START_FAILED",
                    "Impossible de démarrer dnstt-client : ${e.message}",
                    null
                )
            }
            return
        }

        // Thread dédié à la lecture continue de stdout/stderr vers l'écran de logs Flutter
        executor.execute {
            try {
                BufferedReader(InputStreamReader(process.inputStream)).use { reader ->
                    var line: String?
                    while (reader.readLine().also { line = it } != null) {
                        val trimmed = line?.trim().orEmpty()
                        if (trimmed.isNotEmpty()) {
                            synchronized(recentErrors) {
                                if (recentErrors.length < 1000) {
                                    if (recentErrors.isNotEmpty()) recentErrors.append(" | ")
                                    recentErrors.append(trimmed)
                                }
                            }
                            emitLog("dnstt: $trimmed")
                        }
                    }
                }
            } catch (_: Exception) {
                // Flux fermé à l'arrêt du processus
            } finally {
                val exitCode = try {
                    process.waitFor()
                } catch (_: Exception) {
                    -1
                }
                if (!intentionalStop.get() && dnsttProcess === process) {
                    dnsttProcess = null
                    emitLog("dnstt-client s'est terminé (code=$exitCode)")
                    mainHandler.post {
                        slowDnsChannel?.invokeMethod("onSlowDnsStopped", exitCode)
                    }
                }
            }
        }

        // Attendre que le socket local 127.0.0.1:localPort soit prêt (ou détecter un échec rapide)
        val deadline = System.currentTimeMillis() + 5000L
        var portListening = false
        while (System.currentTimeMillis() < deadline) {
            if (!process.isAlive) {
                break
            }
            if (isLocalPortOpen(localPort)) {
                portListening = true
                break
            }
            try {
                Thread.sleep(150)
            } catch (_: InterruptedException) {
                break
            }
        }

        if (!process.isAlive) {
            val errMsg = synchronized(recentErrors) { recentErrors.toString() }
                .ifEmpty { "Processus arrêté immédiatement (vérifiez NS, Public Key ou Resolver)." }
            dnsttProcess = null
            emitLog("Échec dnstt-client : $errMsg")
            mainHandler.post {
                result.error("DNSTT_EXITED", errMsg, null)
            }
            return
        }

        emitLog(
            if (portListening) {
                "Tunnel local dnstt-client prêt sur $localAddr ✓"
            } else {
                "Processus dnstt-client actif sur $localAddr (attente handshake SSH)..."
            }
        )

        mainHandler.post {
            result.success(
                mapOf(
                    "started" to true,
                    "localHost" to "127.0.0.1",
                    "localPort" to localPort,
                    "portListening" to portListening,
                    "binaryPath" to binary.absolutePath
                )
            )
        }
    }

    private fun isLocalPortOpen(port: Int): Boolean {
        return try {
            Socket().use { socket ->
                socket.connect(InetSocketAddress("127.0.0.1", port), 150)
                true
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun stopDnsttProcess() {
        intentionalStop.set(true)
        val proc = dnsttProcess ?: return
        dnsttProcess = null
        try {
            if (proc.isAlive) {
                proc.destroy()
                var waited = 0
                while (proc.isAlive && waited < 600) {
                    Thread.sleep(100)
                    waited += 100
                }
                if (proc.isAlive) {
                    proc.destroyForcibly()
                }
            }
            emitLog("Processus dnstt-client arrêté ✓")
        } catch (e: Exception) {
            emitLog("Erreur arrêt dnstt-client : ${e.message}")
        }
    }

    private fun emitLog(message: String) {
        mainHandler.post {
            slowDnsChannel?.invokeMethod("onSlowDnsLog", message)
        }
    }

    override fun onDestroy() {
        stopDnsttProcess()
        executor.shutdownNow()
        super.onDestroy()
    }
}
