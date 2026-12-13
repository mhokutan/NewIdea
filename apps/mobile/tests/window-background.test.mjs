// Run: node --test apps/mobile/tests/window-background.test.mjs
// Mac mini test 2026-12-08, bug 9: the iOS app window gets the splash color the moment it is shown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { addWindowBackground, MARK } = createRequire(import.meta.url)("../plugins/window-background.js");

// The Expo SDK 57 AppDelegate as prebuild makes it with enableSceneSupport (checked 2026-12-09).
const SDK57 = `internal import Expo
import React
import ReactAppDependencyProvider

@main
class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
`;

test("adds the observer method inside the class and registers it first thing", () => {
  const out = addWindowBackground(SDK57);
  assert.ok(out);
  const method = out.indexOf(`@objc func ${MARK}(_ note: Notification)`), fn = out.indexOf("public override func application(");
  assert.ok(method > out.indexOf("class AppDelegate") && method < fn, "method sits in the class, before didFinishLaunching");
  const body = out.indexOf(") -> Bool {\n") + ") -> Bool {\n".length;
  assert.ok(out.slice(body).startsWith(`    NotificationCenter.default.addObserver(self, selector: #selector(${MARK}(_:))`));
  assert.match(out, /UIColor\(named: "SplashScreenBackground"\)/);
  assert.match(out, /type\(of: w\) == UIWindow\.self/, "system windows are left alone");
});

test("runs once and skips unknown files", () => {
  const once = addWindowBackground(SDK57);
  assert.equal(addWindowBackground(once), once);
  assert.equal(addWindowBackground("class X {}"), null);
});
