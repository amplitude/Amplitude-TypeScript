import Foundation
import AmplitudeSessionReplay
import AmplitudeCore
import React

@objc(PluginSessionReplayReactNative)
class PluginSessionReplayReactNative: RCTEventEmitter {
    
    // Serialize capture startup with invalidation without holding stateLock in SDK calls.
    private let lifecycleLock = NSLock()
    private let stateLock = NSLock()
    private var currentSessionReplay: SessionReplay?
    var sessionReplay: SessionReplay! {
        get { stateLock.withLock { currentSessionReplay } }
        set { stateLock.withLock { currentSessionReplay = newValue } }
    }
    private var hasUiChangeListeners = false
    private var recordingRequested = false
    private var invalidated = false
    private var uiChangeReceiver: UiChangeReceiver?

    @objc(isRecording:reject:)
    func isRecording(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
        // SDK >= 0.16.1 synchronizes isProviding internally; read it outside our lock.
        let (requested, replay) = stateLock.withLock {
            (!invalidated && recordingRequested, currentSessionReplay)
        }
        resolve(requested && (replay?.isProviding ?? false))
    }
    private func attachUiChangeReceiver() {
        guard let provider = sessionReplay else { return }
        let receiver = UiChangeReceiver { [weak self] receiver, timestamp in
            guard let self = self else { return }
            self.stateLock.withLock {
                // JS cannot distinguish callbacks from an SDK instance already replaced.
                guard !self.invalidated, self.hasUiChangeListeners, self.recordingRequested,
                      self.uiChangeReceiver === receiver else { return }
                self.sendEvent(withName: "amplitudeSessionReplayUiChange", body: ["timestamp": timestamp])
            }
        }
        stateLock.withLock { uiChangeReceiver = receiver }
        provider.addInterfaceSignalReceiver(receiver)
    }

    private func removeUiChangeReceiver() {
        let (provider, receiver) = stateLock.withLock {
            let receiver = uiChangeReceiver
            uiChangeReceiver = nil
            return (currentSessionReplay, receiver)
        }
        // Never hold the state lock while calling back into the SDK.
        if let receiver = receiver { provider?.removeInterfaceSignalReceiver(receiver) }
    }

    override func supportedEvents() -> [String]! {
        return ["amplitudeSessionReplayUiChange"]
    }

    override func startObserving() {
        stateLock.withLock { hasUiChangeListeners = !invalidated }
    }

    override func stopObserving() {
        stateLock.withLock { hasUiChangeListeners = false }
    }
    
    @objc(setup:deviceId:sessionId:serverZone:sampleRate:enableRemoteConfig:logLevel:autoStart:maskLevel:recordLogOptions:quality:resolve:reject:)
    func setup(_ apiKey: String,
               deviceId: String,
               sessionId: NSNumber,
               serverZone: String,
               sampleRate: Float,
               enableRemoteConfig: Bool,
               logLevel: Int,
               autoStart: Bool,
               maskLevel: String,
               recordLogOptions: NSDictionary?,
               quality: String,
               resolve: RCTPromiseResolveBlock,
               reject: RCTPromiseRejectBlock) -> Void {
        lifecycleLock.lock()
        defer { lifecycleLock.unlock() }
        guard stateLock.withLock({ !invalidated }) else {
            resolve(nil)
            return
        }
        print(
            """
            setup:
            API Key: \(apiKey)
            Device Id: \(deviceId)
            Session Id: \(sessionId)
            Server Zone: \(serverZone)
            Sample Rate: \(sampleRate)
            Enable Remote Config: \(enableRemoteConfig)
            Log Level: \(logLevel)
            Auto Start: \(autoStart)
            Mask Level: \(maskLevel)
            Quality: \(quality)
            """
        )
        let logger = ConsoleLogger(logLevel: logLevel)
        let qualityProfile = QualityProfile.fromString(quality, logger: logger)
        removeUiChangeReceiver()
        stateLock.withLock { recordingRequested = false }
        sessionReplay?.stop()
        sessionReplay = SessionReplay(apiKey:apiKey,
                                      deviceId: deviceId,
                                      sessionId: sessionId.int64Value,
                                      sampleRate: sampleRate,
                                      quality: qualityProfile,
                                      logger: logger,
                                      serverZone: serverZone == "EU" ? .EU : .US,
                                      maskLevel: .fromString(maskLevel),
                                      enableRemoteConfig: enableRemoteConfig,
                                      recordLogOptions: .fromDictionary(recordLogOptions))
        // Log what the SDK actually uses: 'auto' resolves per device model here.
        logger.log(message: "Resolved quality: \(sessionReplay.quality.name)")
        attachUiChangeReceiver()
        if (autoStart) {
            stateLock.withLock { recordingRequested = true }
            sessionReplay.start()
        }
        resolve(nil)
    }
    
    @objc(setSessionId:resolve:reject:)
    func setSessionId(_ sessionId: NSNumber, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
      print("setSessionId: \(sessionId)")
      sessionReplay.sessionId = sessionId.int64Value
      resolve(nil)
    }
    
    @objc(getSessionId:reject:)
    func getSessionId(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
      print("getSessionId")
      resolve(NSNumber(value:sessionReplay.sessionId))
    }
    
    @objc(getSessionReplayProperties:reject:)
    func getSessionReplayProperties(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
      print("getSessionReplayProperties")
      resolve(sessionReplay.additionalEventProperties)
    }
    
    @objc(start:reject:)
    func start(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        lifecycleLock.lock()
        defer { lifecycleLock.unlock() }
        guard stateLock.withLock({ !invalidated }) else {
            resolve(nil)
            return
        }
      print("start")
      stateLock.withLock { recordingRequested = true }
      sessionReplay.start()
      resolve(nil)
    }
    
    @objc(stop:reject:)
    func stop(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
      print("stop")
      stateLock.withLock { recordingRequested = false }
      sessionReplay.stop()
      resolve(nil)
    }
    
    @objc(flush:reject:)
    func flush(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
      print("flush")
      sessionReplay.flush()
      resolve(nil)
    }
    
    @objc(recordLog:message:timestamp:)
    func recordLog(_ level: String, message: String, timestamp: Double) {
        sessionReplay?.recordLog(level: .fromString(level),
                                 message: message,
                                 date: Date(timeIntervalSince1970: timestamp / 1000))
    }

    @objc(teardown:reject:)
    func teardown(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        lifecycleLock.lock()
        defer { lifecycleLock.unlock() }
      print("teardown")
      stateLock.withLock { recordingRequested = false }
      removeUiChangeReceiver()
      sessionReplay.stop()
      resolve(nil)
    }

    override func invalidate() {
        lifecycleLock.lock()
        defer { lifecycleLock.unlock() }
        stateLock.withLock {
            invalidated = true
            hasUiChangeListeners = false
            recordingRequested = false
        }
        removeUiChangeReceiver()
        sessionReplay?.stop()
        super.invalidate()
    }
}

private final class UiChangeReceiver: InterfaceSignalReceiver, @unchecked Sendable {
    private let uiChangeCallback: (UiChangeReceiver, Double) -> Void

    init(uiChangeCallback: @escaping (UiChangeReceiver, Double) -> Void) {
        self.uiChangeCallback = uiChangeCallback
    }

    func onInterfaceChanged(signal: InterfaceChangeSignal) {
        uiChangeCallback(self, signal.time.timeIntervalSince1970 * 1000)
    }

    func onStartProviding() {}
    func onStopProviding() {}
}

extension RecordLogLevel {
    static func fromString(_ level: String) -> RecordLogLevel {
        switch level {
        case "error": return .error
        case "warn": return .warn
        case "log": return .log
        default: return RecordLogLevel(level)
        }
    }
}

extension RecordLogOptions {
    // Only user-supplied limits are passed so the SDK keeps ownership of the defaults.
    static func fromDictionary(_ options: NSDictionary?) -> RecordLogOptions {
        let count = (options?["logCountThreshold"] as? NSNumber)?.intValue
        let length = (options?["maxMessageLength"] as? NSNumber)?.intValue
        switch (count, length) {
        case let (count?, length?): return RecordLogOptions(logCountThreshold: count, maxMessageLength: length)
        case let (count?, nil): return RecordLogOptions(logCountThreshold: count)
        case let (nil, length?): return RecordLogOptions(maxMessageLength: length)
        case (nil, nil): return RecordLogOptions()
        }
    }
}

extension MaskLevel {
    static func fromString(_ input: String) -> MaskLevel {
        switch input.lowercased() {
        case "light":
            return .light
        case "medium":
            return .medium
        case "conservative":
            return .conservative
        default:
            return .medium
        }
    }
}

extension QualityProfile {
    /// Maps the JS `quality` option. Unknown values fall back to `.high`, the
    /// SDK default, and log a warning.
    static func fromString(_ input: String, logger: CoreLogger?) -> QualityProfile {
        switch input.lowercased() {
        case "low":
            return .low
        case "medium":
            return .medium
        case "high":
            return .high
        case "auto":
            return QualityProfile.automatic
        default:
            logger?.warn(message: "Unknown quality '\(input)'; expected low, medium, high or auto. Using high.")
            return .high
        }
    }

    /// Case name for logs: string interpolation of an @objc enum prints only its type name.
    var name: String {
        switch self {
        case .low:
            return "low"
        case .medium:
            return "medium"
        case .high:
            return "high"
        @unknown default:
            return "unknown(\(rawValue))"
        }
    }
}
