// swift-tools-version: 5.9
//
// Swift Package Manager manifest for React Native's SwiftPM autolinking (RN 0.87+).
// CocoaPods apps keep using amplitude-react-native.podspec and never read this file.
//
// React Native links this directory through a symlink at
// <app>/ios/build/generated/autolinking/libs/AmplitudeReactNative and SwiftPM resolves the
// relative ReactNative path below against that symlink, so this manifest only resolves
// inside an app that has run `npx react-native spm`.
//
// SwiftPM can't compile Swift and Objective-C in one target, so this folder is built as two:
// the Swift implementation, and the Objective-C files that register it with React Native
// through RCT_EXTERN_MODULE. Add any new source file to the matching list below.

import PackageDescription

let reactNativeProducts: [Target.Dependency] = [
  .product(name: "ReactHeaders", package: "ReactNative"),
  .product(name: "ReactNativeHeaders", package: "ReactNative"),
  .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
]

let package = Package(
  name: "AmplitudeReactNative",
  platforms: [.iOS("15.1")],
  products: [
    .library(
      name: "AmplitudeReactNative",
      targets: ["AmplitudeReactNative", "AmplitudeReactNativeSwift"]),
  ],
  dependencies: [
    .package(name: "ReactNative", path: "../../../../xcframeworks"),
  ],
  targets: [
    .target(
      name: "AmplitudeReactNativeSwift",
      dependencies: reactNativeProducts,
      path: ".",
      sources: [
        "AmplitudeReactNative.swift",
        "AmplitudeReactNativeConnectivity.swift",
        "AppleContextProvider.swift",
        "LegacyDatabaseStorage.swift",
      ]),
    .target(
      name: "AmplitudeReactNative",
      dependencies: ["AmplitudeReactNativeSwift"] + reactNativeProducts,
      path: ".",
      sources: [
        "AmplitudeReactNative.m",
        "AmplitudeReactNativeConnectivity.m",
      ],
      publicHeadersPath: "."),
  ]
)
