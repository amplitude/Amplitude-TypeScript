import Foundation
import AmplitudeSessionReplay
import AmplitudeCore
import React

@objc(AMPNativeSessionReplay)
class NativeSessionReplay: RCTEventEmitter {
    // Serialize capture startup with invalidation without holding stateLock in SDK calls.
    private let lifecycleLock = NSLock()
    private let stateLock = NSLock()
    private var currentSessionReplay: SessionReplay?
    var sessionReplay: SessionReplay? {
        get { stateLock.withLock { currentSessionReplay } }
        set { stateLock.withLock { currentSessionReplay = newValue } }
    }
    var logger: CoreLogger?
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
                self.sendEvent(withName: "amplitudeSessionReplayReactNativeUiChange", body: ["timestamp": timestamp])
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
        return ["amplitudeSessionReplayReactNativeUiChange"]
    }

    override func startObserving() {
        stateLock.withLock { hasUiChangeListeners = !invalidated }
    }

    override func stopObserving() {
        stateLock.withLock { hasUiChangeListeners = false }
    }
    
    override init() {
        super.init()
        print("NativeSessionReplay init")
    }
    
    @objc(setup:resolve:reject:)
    func setup(_ config: NSDictionary, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        lifecycleLock.lock()
        defer { lifecycleLock.unlock() }
        guard stateLock.withLock({ !invalidated }) else {
            resolve(nil)
            return
        }
        guard let apiKey = config["apiKey"] as? String,
              let serverZone = config["serverZone"] as? String,
              let sampleRate = config["sampleRate"] as? NSNumber,
              let enableRemoteConfig = config["enableRemoteConfig"] as? Bool,
              let logLevel = config["logLevel"] as? Int,
              let maskLevel = config["maskLevel"] as? String,
              let optOut = config["optOut"] as? Bool,
              let customSessionId = config["customSessionId"] as? String else {
            reject("INVALID_CONFIG", "Invalid configuration parameters", nil)
            return
        }
        
        let deviceId = config["deviceId"] as? String
        let createdLogger = OSLogger(logLevel: LogLevel(rawValue: logLevel) ?? .warn)
        logger = createdLogger
        // Optional for compatibility: a missing value means the SDK default (.high).
        let qualityString = config["quality"] as? String
        let quality = QualityProfile.fromString(qualityString, logger: createdLogger)
        
        createdLogger.log(message:
            """
            setup:
            API Key: \(apiKey)
            Device ID: \(deviceId ?? "null")
            Custom Session ID: \(customSessionId)
            Server Zone: \(serverZone)
            Sample Rate: \(sampleRate)
            Enable Remote Config: \(enableRemoteConfig)
            Log Level: \(logLevel)
            Mask Level: \(maskLevel)
            Quality: \(qualityString ?? "nil")
            Opt Out: \(optOut)
            """
        )
        
        removeUiChangeReceiver()
        stateLock.withLock { recordingRequested = false }
        sessionReplay?.stop()
        sessionReplay = SessionReplay(
            apiKey: apiKey,
            deviceId: deviceId,
            sessionId: -1,
            optOut: optOut,
            sampleRate: Float(truncating: sampleRate),
            quality: quality,
            logger: createdLogger,
            serverZone: serverZone == "EU" ? .EU : .US,
            maskLevel: .fromString(maskLevel),
            enableRemoteConfig: enableRemoteConfig,
            recordLogOptions: .fromDictionary(config["recordLogOptions"] as? NSDictionary)
        )

        sessionReplay?.customSessionId = customSessionId
        // Log what the SDK actually uses: 'auto' resolves per device model here.
        createdLogger.log(message: "Resolved quality: \((sessionReplay?.quality ?? quality).name)")
        attachUiChangeReceiver()

        resolve(nil)
    }
    
    @objc(setCustomSessionId:resolve:reject:)
    func setCustomSessionId(_ customSessionId: NSString, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        logger?.debug(message: "setCustomSessionId: \(customSessionId)")
        sessionReplay?.customSessionId = customSessionId as String
        resolve(nil)
    }

    @objc(getCustomSessionId:reject:)
    func getCustomSessionId(
        _ resolve: RCTPromiseResolveBlock,
        reject: RCTPromiseRejectBlock
    ) {
        logger?.debug(message: "getCustomSessionId")
        resolve(sessionReplay?.customSessionId ?? "-1")
    }
    
    @objc(setDeviceId:resolve:reject:)
    func setDeviceId(_ deviceId: NSString, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        logger?.debug(message: "setDeviceId: \(deviceId)")
        sessionReplay?.deviceId = deviceId as String?
        resolve(nil)
    }

    @objc(setOptOut:resolve:reject:)
    func setOptOut(_ optOut: Bool, resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        logger?.debug(message: "setOptOut: \(optOut)")
        sessionReplay?.optOut = optOut
        resolve(nil)
    }
    
    @objc(start:reject:)
    func start(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        lifecycleLock.lock()
        defer { lifecycleLock.unlock() }
        guard stateLock.withLock({ !invalidated }) else {
            resolve(nil)
            return
        }
        logger?.debug(message: "start")
        stateLock.withLock { recordingRequested = true }
        sessionReplay?.start()
        resolve(nil)
    }
    
    @objc(stop:reject:)
    func stop(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        logger?.debug(message: "stop")
        stateLock.withLock { recordingRequested = false }
        sessionReplay?.stop()
        resolve(nil)
    }
    
    @objc(flush:reject:)
    func flush(_ resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) -> Void {
        logger?.debug(message: "flush")
        sessionReplay?.flush()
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
        logger?.debug(message: "teardown")
        tearDownSessionReplay()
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
        print("invalidate")
        tearDownSessionReplay()
        super.invalidate()
    }

    private func tearDownSessionReplay() {
        stateLock.withLock { recordingRequested = false }
        removeUiChangeReceiver()
        sessionReplay?.stop()
        sessionReplay = nil
        logger = nil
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
    /// Maps the JS `quality` option. `nil` (not sent) and unknown values fall
    /// back to `.high`, the SDK default; unknown values also log a warning.
    static func fromString(_ input: String?, logger: CoreLogger?) -> QualityProfile {
        guard let input = input else {
            return .high
        }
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
