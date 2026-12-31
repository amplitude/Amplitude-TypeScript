package com.amplitude.pluginsessionreplayreactnative

import com.amplitude.android.sessionreplay.SessionReplay
import com.amplitude.android.sessionreplay.config.MaskLevel
import com.amplitude.android.sessionreplay.config.PrivacyConfig
import com.amplitude.android.sessionreplay.config.RecordLogLevel
import com.amplitude.android.sessionreplay.config.RecordLogOptions
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import java.util.concurrent.atomic.AtomicBoolean
import com.amplitude.common.Logger
import com.amplitude.common.android.LogcatLogger
import com.amplitude.core.ServerZone
import com.amplitude.core.events.BaseEvent
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class PluginSessionReplayReactNativeModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {
  // SDK calls can synchronously emit UI changes, so use a separate lifecycle lock.
  private val lifecycleLock = Any()
  private val hasReportedRecordLogFailure = AtomicBoolean(false)
  private lateinit var sessionReplay: SessionReplay
  @Volatile private var recordingRequested = false
  @Volatile private var invalidated = false
  @Volatile private var uiChangeReceiver: Any? = null
  private var listenerCount = 0

  private fun emitUiChange(receiver: Any) {
    val timestamp = System.currentTimeMillis().toDouble()
    synchronized(this) {
      if (listenerCount == 0 || uiChangeReceiver !== receiver || invalidated || !recordingRequested ||
        !reactContext.hasActiveReactInstance()) return
      try {
        val signal = Arguments.createMap().apply { putDouble("timestamp", timestamp) }
        reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("amplitudeSessionReplayUiChange", signal)
      } catch (_: RuntimeException) {
        // The React instance can be destroyed between the check and the emission.
      }
    }
  }

  override fun getName(): String {
    return "PluginSessionReplayReactNative"
  }

  @ReactMethod
  fun setup(apiKey: String, deviceId: String?, sessionId: Double, serverZone: String?, sampleRate: Double, enableRemoteConfig: Boolean, logLevel: Int, autoStart: Boolean, maskLevel: String, recordLogOptions: ReadableMap?, @Suppress("UNUSED_PARAMETER") quality: String) = synchronized(lifecycleLock) {
    // `quality` is iOS only; Android ignores it. The parameter still has to exist
    // because JS passes the same positional arguments on both platforms, and the
    // bridge rejects a call whose argument count doesn't match.
    LogcatLogger.logger.logMode = when (logLevel) {
        0 -> Logger.LogMode.OFF
        1 -> Logger.LogMode.ERROR
        2 -> Logger.LogMode.WARN
        3 -> Logger.LogMode.INFO
        4 -> Logger.LogMode.DEBUG
        else -> Logger.LogMode.WARN
    }

    val mappedMaskLevel = when (maskLevel.lowercase()) {
        "light" -> MaskLevel.LIGHT
        "medium" -> MaskLevel.MEDIUM
        "conservative" -> MaskLevel.CONSERVATIVE
        else -> MaskLevel.MEDIUM
    }

    LogcatLogger.logger.debug("""
        setup:
        API Key: $apiKey
        Device Id: $deviceId
        Session Id: $sessionId
        Server Zone: ${serverZone ?: "NULL"}
        Sample Rate: $sampleRate
        Enable Remote Config: $enableRemoteConfig
        Log Level: $logLevel
        Auto Start: $autoStart
        Mask Level: $maskLevel
    """.trimIndent())

    if (invalidated) return@synchronized
    val receiver = Any()
    // Construct without capturing so a failed replacement leaves the current
    // recorder and its UI-change receiver untouched.
    val nextSessionReplay = SessionReplay(
      apiKey,
      reactContext.applicationContext,
      deviceId ?: "",
      sessionId.toLong(),
      logger = LogcatLogger.logger,
      sampleRate = sampleRate,
      enableRemoteConfig = enableRemoteConfig,
      serverZone = when (serverZone) {
        "EU" -> ServerZone.EU
        else -> ServerZone.US
      },
      autoStart = false,
      privacyConfig = PrivacyConfig(maskLevel = mappedMaskLevel),
      uiChangeCallback = { emitUiChange(receiver) },
      recordLogOptions = recordLogOptions(recordLogOptions),
    )
    val previousSessionReplay = if (::sessionReplay.isInitialized) sessionReplay else null
    synchronized(this) {
      uiChangeReceiver = receiver
      recordingRequested = false
    }
    sessionReplay = nextSessionReplay
    hasReportedRecordLogFailure.set(false)
    previousSessionReplay?.shutdown()
    if (autoStart) start()
  }

  @ReactMethod
  fun isRecording(promise: Promise) {
    promise.resolve(!invalidated && recordingRequested && ::sessionReplay.isInitialized && sessionReplay.isRecording())
  }

  @ReactMethod
  fun addListener(eventName: String) {
    synchronized(this) {
      if (!invalidated) listenerCount++
    }
  }

  @ReactMethod
  fun removeListeners(count: Double) {
    synchronized(this) {
      listenerCount = (listenerCount - count.toInt().coerceAtLeast(0)).coerceAtLeast(0)
    }
  }

  @ReactMethod
  fun setSessionId(sessionId: Double) {
    sessionReplay.setSessionId(sessionId.toLong())
  }

  @ReactMethod
  fun getSessionId(promise: Promise) {
    promise.resolve(sessionReplay.getSessionId().toDouble())
  }

  @ReactMethod
  fun onEvent(eventType: String, eventProperties: ReadableMap?, promise: Promise) = synchronized(lifecycleLock) {
    try {
      if (!invalidated && ::sessionReplay.isInitialized) {
        sessionReplay.onEvent(BaseEvent().also { event ->
          event.eventType = eventType
          event.eventProperties = eventProperties?.toHashMap()?.toMutableMap<String, Any?>()
        })
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("ON_EVENT_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setUserProperties(userProperties: ReadableMap, promise: Promise) = synchronized(lifecycleLock) {
    try {
      if (!invalidated && ::sessionReplay.isInitialized) {
        sessionReplay.setUserProperties(userProperties.toHashMap())
      }
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("SET_USER_PROPERTIES_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun getSessionReplayProperties(promise: Promise) {
    val properties: Map<String, Any> = sessionReplay.getSessionReplayProperties()
    val map: WritableMap = WritableNativeMap()
    for ((key, value) in properties) {
      if (value is String) {
        map.putString(key, value)
      } else if (value is Int) {
        map.putInt(key, value)
      } else if (value is Long) {
        map.putDouble(key, value.toDouble())
      } else if (value is Double) {
        map.putDouble(key, value)
      } else if (value is Boolean) {
        map.putBoolean(key, value)
      }
    }
    promise.resolve(map)
  }

  @ReactMethod
  fun start() = synchronized(lifecycleLock) {
    if (invalidated) return@synchronized
    val (receiver, previousRequest) = synchronized(this) {
      val previousRequest = recordingRequested
      recordingRequested = true
      Pair(uiChangeReceiver, previousRequest)
    }
    try {
      sessionReplay.start()
    } catch (error: Exception) {
      synchronized(this) {
        if (!invalidated && uiChangeReceiver === receiver) recordingRequested = previousRequest
      }
      throw error
    }
  }

  @ReactMethod
  fun stop() = synchronized(lifecycleLock) {
    recordingRequested = false
    sessionReplay.stop()
  }

  @ReactMethod
  fun flush() {
    sessionReplay.flush()
  }

  @ReactMethod
  fun teardown() = synchronized(lifecycleLock) {
    synchronized(this) { uiChangeReceiver = null }
    recordingRequested = false
    sessionReplay.shutdown()
  }

  @ReactMethod
  fun recordLog(level: String, message: String, timestamp: Double) {
    if (!::sessionReplay.isInitialized) return
    try {
      sessionReplay.recordLog(recordLogLevel(level), message, timestamp.toLong())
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
    recordingRequested = false
    if (::sessionReplay.isInitialized) {
      sessionReplay.shutdown()
    }
  }

  private companion object {
    fun recordLogLevel(level: String): RecordLogLevel = when (level) {
      "error" -> RecordLogLevel.Error
      "warn" -> RecordLogLevel.Warn
      "log" -> RecordLogLevel.Log
      else -> RecordLogLevel(level)
    }

    // Only user-supplied limits override the SDK defaults.
    fun recordLogOptions(options: ReadableMap?): RecordLogOptions {
      fun intOrNull(key: String) = if (options?.hasKey(key) == true && options.getType(key) == ReadableType.Number) options.getDouble(key).toInt() else null
      return RecordLogOptions {
        intOrNull("logCountThreshold")?.let { logCountThreshold = it }
        intOrNull("maxMessageLength")?.let { maxMessageLength = it }
      }
    }
  }
}
