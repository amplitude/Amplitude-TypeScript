package com.amplitude.sessionreplayreactnative

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReadableMap

// Legacy-arch counterpart of the codegen spec: same method signatures so the
// module's `override`s compile against both bases.
abstract class SessionReplayReactNativeSpec(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {
  abstract fun isRecording(promise: Promise)
  abstract fun addListener(eventName: String)
  abstract fun removeListeners(count: Double)
  abstract fun setup(config: ReadableMap, promise: Promise)
  abstract fun onEvent(eventType: String, eventProperties: ReadableMap?, promise: Promise)
  abstract fun setUserProperties(userProperties: ReadableMap, promise: Promise)
  abstract fun setCustomSessionId(customSessionId: String, promise: Promise)
  abstract fun getCustomSessionId(promise: Promise)
  abstract fun setDeviceId(deviceId: String?, promise: Promise)
  abstract fun setOptOut(optOut: Boolean, promise: Promise)
  abstract fun start(promise: Promise)
  abstract fun stop(promise: Promise)
  abstract fun flush(promise: Promise)
  abstract fun teardown(promise: Promise)
  abstract fun recordLog(level: String, message: String, timestamp: Double)
}
