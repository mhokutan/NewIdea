// Pure text change for the iOS AppDelegate (used by app.config.ts, tested by tests/window-background.test.mjs).
// The scene delegate makes the app window with no background color, which shows black until React Native and
// expo-system-ui paint it. This gives that one window the splash color (SplashScreenBackground in the asset
// catalog: white in light mode, navy in dark mode) the moment it becomes visible. Only a plain UIWindow without a
// color is touched, once, so system windows (keyboard, text effects) stay transparent.
const MARK = 'promoVoteWindowVisible';
const METHOD = `  // PromoVote: no black gap at launch in dark mode (Mac mini test 2026-12-08, plugins/window-background.js)
  @objc func ${MARK}(_ note: Notification) {
    guard let w = note.object as? UIWindow, type(of: w) == UIWindow.self, w.backgroundColor == nil else { return }
    w.backgroundColor = UIColor(named: "SplashScreenBackground")
    NotificationCenter.default.removeObserver(self, name: UIWindow.didBecomeVisibleNotification, object: nil)
  }

`;
const LINE = `    NotificationCenter.default.addObserver(self, selector: #selector(${MARK}(_:)), name: UIWindow.didBecomeVisibleNotification, object: nil)\n`;

function addWindowBackground(contents) {
  if (contents.includes(MARK)) return contents;
  const i = contents.indexOf('didFinishLaunchingWithOptions');
  if (i < 0) return null;
  const f = contents.lastIndexOf('func application(', i);
  if (f < 0) return null;
  const lineStart = contents.lastIndexOf('\n', f) + 1;
  const m = /\)\s*->\s*Bool\s*\{[ \t]*\r?\n/.exec(contents.slice(i));
  if (!m) return null;
  const body = i + m.index + m[0].length;
  return contents.slice(0, lineStart) + METHOD + contents.slice(lineStart, body) + LINE + contents.slice(body);
}

module.exports = { MARK, addWindowBackground };
