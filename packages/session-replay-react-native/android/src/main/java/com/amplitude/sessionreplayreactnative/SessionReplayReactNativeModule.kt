package com.amplitude.sessionreplayreactnative

import com.amplitude.android.sessionreplay.SessionReplay
import com.amplitude.android.sessionreplay.config.MaskLevel
import com.amplitude.android.sessionreplay.config.PrivacyConfig
import com.amplitude.android.sessionreplay.config.RecordLogLevel
import com.amplitude.android.sessionreplay.config.RecordLogOptions
import com.amplitude.common.Logger
import com.amplitude.common.android.LogcatLogger
import com.amplitude.core.ServerZone
import com.amplitude.core.events.BaseEvent
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import java.util.concurrent.atomic.AtomicBoolean
import com.facebook.react.modules.core.DeviceEventManagerModule

// `@ReactMethod` is required on the legacy architecture and ignored on the new
// one, so it stays on the overrides below.
class SessionReplayReactNativeModule(private val reactContext: ReactApplicationContext) :
  SessionReplayReactNativeSpec(reactContext) {
  private data class NativeConfig(
    val apiKey: String,
    val deviceId: String?,
    val customSessionId: String,
    val serverZone: String,
    val sampleRate: Double,
    val enableRemoteConfig: Boolean,
    val optOut: Boolean,
    val maskLevel: MaskLevel,
    val recordLogOptions: RecordLogOptions,
    val userProperties: Map<String, Any?> = emptyMap(),
  )

  // Never hold the UI-event state monitor while calling into the SDK.
  private val lifecycleLock = Any()
  private val hasReportedRecordLogFailure = AtomicBoolean(false)
  @Volatile private var sessionReplay: SessionReplay? = null
  private var nativeConfig: NativeConfig? = null
  @Volatile private var shouldStart = false
  @Volatile private var invalidated = false
  @Volatile private var uiChangeReceiver: Any? = null
  private var listenerCount = 0

  @ReactMethod
  override fun isRecording(promise: Promise) {
    promise.resolve(!invalidated && shouldStart && sessionReplay?.isRecording() == true)
  }

  @ReactMethod
  override fun addListener(eventName: String) {
    synchronized(this) {
      if (!invalidated) listenerCount++
    }
  }

  @ReactMethod
  override fun removeListeners(count: Double) {
    synchronized(this) {
      listenerCount = (listenerCount - count.toInt().coerceAtLeast(0)).coerceAtLeast(0)
    }
  }

  private fun emitUiChange(receiver: Any) {
    val timestamp = System.currentTimeMillis().toDouble()
    synchronized(this) {
      if (listenerCount == 0 || uiChangeReceiver !== receiver || invalidated || !shouldStart ||
        !reactContext.hasActiveReactInstance()) return
      try {
        val signal = Arguments.createMap().apply { putDouble("timestamp", timestamp) }
        reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("amplitudeSessionReplayReactNativeUiChange", signal)
      } catch (_: RuntimeException) {
        // The React instance can be destroyed between the check and the emission.
      }
    }
  }

  override fun getName(): String {
    return NAME
  }

  @ReactMethod
  override fun setup(config: ReadableMap, promise: Promise) = synchronized(lifecycleLock) {
    if (invalidated) {
      promise.resolve(null)
      return@synchronized
    }
    try {
      val apiKey = config.getString("apiKey") ?: throw IllegalArgumentException("apiKey is required")
      val deviceId = config.getString("deviceId")
      val customSessionId = config.getString("customSessionId")
        ?: throw IllegalArgumentException("customSessionId is required")
      val serverZone = config.getString("serverZone") ?: "US"
      val sampleRate = config.getDouble("sampleRate")
      val enableRemoteConfig = config.getBoolean("enableRemoteConfig")
      val logLevel = config.getInt("logLevel")
      val optOut = config.getBoolean("optOut")
      val maskLevel = when ((config.getString("maskLevel") ?: "medium").lowercase()) {
        "light" -> MaskLevel.LIGHT
        "medium" -> MaskLevel.MEDIUM
        "conservative" -> MaskLevel.CONSERVATIVE
        else -> MaskLevel.MEDIUM
      }

      LogcatLogger.logger.logMode = when (logLevel) {
          0 -> Logger.LogMode.OFF
          1 -> Logger.LogMode.ERROR
          2 -> Logger.LogMode.WARN
          3 -> Logger.LogMode.INFO
          4 -> Logger.LogMode.DEBUG
          else -> Logger.LogMode.WARN
      }

      LogcatLogger.logger.debug("""
          setup:
          API Key: $apiKey
          Device Id: $deviceId
          Custom Session Id: $customSessionId
          Server Zone: $serverZone
          Sample Rate: $sampleRate
          Enable Remote Config: $enableRemoteConfig
          Log Level: $logLevel
          Mask Level: $maskLevel
          Opt Out: $optOut
      """.trimIndent())

      val updatedConfig = NativeConfig(
        apiKey = apiKey,
        deviceId = deviceId,
        customSessionId = customSessionId,
        serverZone = serverZone,
        sampleRate = sampleRate,
        enableRemoteConfig = enableRemoteConfig,
        optOut = optOut,
        maskLevel = maskLevel,
        recordLogOptions = recordLogOptions(config.getMapOrNull("recordLogOptions")),
      )
      rebootSessionReplay(updatedConfig)
      nativeConfig = updatedConfig
      shouldStart = false

      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SETUP_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun onEvent(eventType: String, eventProperties: ReadableMap?, promise: Promise) = synchronized(lifecycleLock) {
    try {
      sessionReplay?.onEvent(BaseEvent().also { event ->
        event.eventType = eventType
        event.eventProperties = eventProperties?.toHashMap()?.toMutableMap<String, Any?>()
      })
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("ON_EVENT_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun setUserProperties(userProperties: ReadableMap, promise: Promise) = synchronized(lifecycleLock) {
    try {
      nativeConfig?.let { config ->
        val properties = userProperties.toHashMap()
        nativeConfig = config.copy(userProperties = properties)
        sessionReplay?.setUserProperties(properties)
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SET_USER_PROPERTIES_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun setCustomSessionId(customSessionId: String, promise: Promise) {
    try {
      nativeConfig = requireNotNull(nativeConfig).copy(customSessionId = customSessionId)
      sessionReplay?.setCustomSessionId(customSessionId)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SET_CUSTOM_SESSION_ID_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun getCustomSessionId(promise: Promise) {
    try {
      promise.resolve(sessionReplay?.getCustomSessionId() ?: nativeConfig?.customSessionId ?: "-1")
    } catch (e: Exception) {
      promise.reject("GET_CUSTOM_SESSION_ID_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun setDeviceId(deviceId: String?, promise: Promise) {
    try {
      nativeConfig = requireNotNull(nativeConfig).copy(deviceId = deviceId)
      sessionReplay?.setDeviceId(deviceId ?: "")
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SET_DEVICE_ID_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun setOptOut(optOut: Boolean, promise: Promise) = synchronized(lifecycleLock) {
    if (invalidated) {
      promise.resolve(null)
      return@synchronized
    }
    try {
      val currentConfig = requireNotNull(nativeConfig)
      if (currentConfig.optOut == optOut) {
        promise.resolve(null)
        return@synchronized
      }

      // session-replay-android has no public runtime opt-out setter, so retain
      // the bridge config and skip constructing the native SDK while opted out.
      // Create the next instance before shutting the current one down so a
      // constructor failure leaves native state unchanged (and retryable).
      val updatedConfig = currentConfig.copy(optOut = optOut)
      rebootSessionReplay(updatedConfig)
      nativeConfig = updatedConfig
      if (shouldStart && !optOut) {
        sessionReplay?.start()
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SET_OPT_OUT_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun start(promise: Promise) = synchronized(lifecycleLock) {
    if (invalidated) {
      promise.resolve(null)
      return@synchronized
    }
    try {
      shouldStart = true
      sessionReplay?.start()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("START_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun stop(promise: Promise) = synchronized(lifecycleLock) {
    try {
      shouldStart = false
      sessionReplay?.stop()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("STOP_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun flush(promise: Promise) {
    try {
      sessionReplay?.flush()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("FLUSH_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun teardown(promise: Promise) = synchronized(lifecycleLock) {
    synchronized(this) { uiChangeReceiver = null }
    try {
      sessionReplay?.shutdown()
      sessionReplay = null
      nativeConfig = null
      shouldStart = false
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("TEARDOWN_ERROR", e.message, e)
    }
  }

  @ReactMethod
  override fun recordLog(level: String, message: String, timestamp: Double) {
    try {
      sessionReplay?.recordLog(recordLogLevel(level), message, timestamp.toLong())
    } catch (e: Exception) {
      // A void method has no promise to reject; an escaping exception would crash the app.
      if (hasReportedRecordLogFailure.compareAndSet(false, true)) {
        LogcatLogger.logger.error("recordLog failed; further failures are not reported: ${e.message}")
      }
    }
  }

  override fun invalidate() = synchronized(lifecycleLock) {
    synchronized(this) {
      invalidated = true
      uiChangeReceiver = null
      listenerCount = 0
    }
    sessionReplay?.shutdown()
    sessionReplay = null
    nativeConfig = null
    shouldStart = false
  }

  private fun rebootSessionReplay(config: NativeConfig) {
    val receiver = Any()
    val nextSessionReplay = if (config.optOut) {
      LogcatLogger.logger.debug("skipping SessionReplay init because optOut=true")
      null
    } else {
      createSessionReplay(config, receiver)
    }
    synchronized(this) { uiChangeReceiver = if (nextSessionReplay == null) null else receiver }
    sessionReplay?.shutdown()
    sessionReplay = nextSessionReplay
    hasReportedRecordLogFailure.set(false)
  }

  private fun createSessionReplay(config: NativeConfig, receiver: Any): SessionReplay {
    val sessionReplay = SessionReplay(
      apiKey = config.apiKey,
      context = reactContext.applicationContext,
      deviceId = config.deviceId ?: "",
      sessionId = -1L,
      optOut = config.optOut,
      sampleRate = config.sampleRate,
      logger = LogcatLogger.logger,
      enableRemoteConfig = config.enableRemoteConfig,
      serverZone = when (config.serverZone) {
        "EU" -> ServerZone.EU
        else -> ServerZone.US
      },
      autoStart = false,
      privacyConfig = PrivacyConfig(maskLevel = config.maskLevel),
      uiChangeCallback = { emitUiChange(receiver) },
      recordLogOptions = config.recordLogOptions,
    )
    // Changing the session ID evaluates targeting with the current properties.
    sessionReplay.setUserProperties(config.userProperties)
    sessionReplay.setCustomSessionId(config.customSessionId)
    return sessionReplay
  }

  companion object {
    const val NAME = "AMPNativeSessionReplay"

    private fun recordLogLevel(level: String): RecordLogLevel = when (level) {
      "error" -> RecordLogLevel.Error
      "warn" -> RecordLogLevel.Warn
      "log" -> RecordLogLevel.Log
      else -> RecordLogLevel(level)
    }

    // Only user-supplied limits override the SDK defaults.
    private fun recordLogOptions(options: ReadableMap?): RecordLogOptions {
      fun intOrNull(key: String) = if (options?.hasKey(key) == true && options.getType(key) == ReadableType.Number) options.getDouble(key).toInt() else null
      return RecordLogOptions {
        intOrNull("logCountThreshold")?.let { logCountThreshold = it }
        intOrNull("maxMessageLength")?.let { maxMessageLength = it }
      }
    }

    private fun ReadableMap.getMapOrNull(key: String): ReadableMap? =
      if (hasKey(key) && !isNull(key)) getMap(key) else null
  }
}
