// Drives the real app in the simulator: a short smoke test, then the store pictures in six languages.
// It never fails the run on one step: every step is written as GECTI, KALDI or DENENMEDI, with a picture when it fails.
import CoreImage
import XCTest

final class Cekim: XCTestCase {
  static let bundle = "com.miapera.promovote"
  let app = XCUIApplication(bundleIdentifier: Cekim.bundle)
  let langs = ["en", "tr", "es", "pt", "fr", "de"]
  var s: [String: String] = [:]

  override func setUp() { continueAfterFailure = true }

  // MARK: helper server
  @discardableResult func ask(_ path: String, _ q: [String: String] = [:], post: Data? = nil) -> [String: Any] {
    var c = URLComponents(string: "http://localhost:8789" + path)!
    c.queryItems = q.map { URLQueryItem(name: $0.key, value: $0.value) }
    c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
    var r = URLRequest(url: c.url!, timeoutInterval: 60)
    if let post { r.httpMethod = "POST"; r.httpBody = post }
    var out: [String: Any] = [:]; let done = DispatchSemaphore(value: 0)
    URLSession.shared.dataTask(with: r) { d, _, _ in if let d, let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] { out = j }; done.signal() }.resume()
    done.wait(); return out
  }
  func log(_ m: String) { print(m); ask("/log", ["m": m]) }
  func shot(_ name: String) { ask("/shot", ["name": name], post: XCUIScreen.main.screenshot().pngRepresentation) }
  /// How bright one part of the picture is, 0 to 1 (area in parts of the screen, from the top).
  func light(_ s: XCUIScreenshot, _ a: CGRect) -> Double {
    guard let i = CIImage(data: s.pngRepresentation) else { return 0 }
    let e = i.extent, box = CGRect(x: a.minX * e.width, y: (1 - a.maxY) * e.height, width: a.width * e.width, height: a.height * e.height)
    guard let f = CIFilter(name: "CIAreaAverage", parameters: [kCIInputImageKey: i, kCIInputExtentKey: CIVector(cgRect: box)]), let o = f.outputImage else { return 0 }
    var p = [UInt8](repeating: 0, count: 4)
    CIContext(options: [.workingColorSpace: NSNull()]).render(o, toBitmap: &p, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: nil)
    return (Double(p[0]) + Double(p[1]) + Double(p[2])) / 765
  }
  /// The videos open with a dark title: looks for some seconds and keeps the picture whose darkest video is brightest.
  func bright(_ name: String, _ areas: [CGRect]) {
    var best: (Double, XCUIScreenshot)?
    for _ in 0..<9 { // A picture with the loading sign over the video never wins.
      let before = like(t("loading")).exists, s = XCUIScreen.main.screenshot(), busy = before || like(t("loading")).exists, l = busy ? -1 : areas.map { light(s, $0) }.min() ?? 0; if best == nil || l > best!.0 { best = (l, s) }; Thread.sleep(forTimeInterval: 0.7) }
    ask("/shot", ["name": name], post: best!.1.pngRepresentation); log("NOT | \(name) isik \(String(format: "%.2f", best!.0))"); if best!.0 < 0 { log("KALDI | \(name) yukleniyor isareti") }
  }
  func step(_ name: String, _ ok: Bool, _ note: String = "") { log("\(ok ? "GECTI" : "KALDI") | \(name)\(note.isEmpty ? "" : " | " + note)"); if !ok { see(name) } }
  /// What was on the screen: a picture and the list of elements.
  func see(_ name: String) { let n = "hata/" + name.replacingOccurrences(of: " ", with: "-").replacingOccurrences(of: ":", with: ""); shot(n); ask("/shot", ["name": n, "ext": "txt"], post: app.debugDescription.data(using: .utf8)) }

  static let keys = ["will_blow_up", "not_for_me", "called", "home_drop", "home_new", "d_title", "d_pick", "d_called", "tab_feed", "tab_explore", "tab_chain", "tab_me", "sign_in", "email", "send_code", "code", "verify", "scout", "name", "handle", "birth", "next", "create", "games", "z_intro_later", "not_now", "ok", "z_name", "z_start_btn", "z_seats_t", "z_inv_take", "z_inv_done", "tab_results", "outcome_wrong", "name_card_t", "back", "net_err_p", "loading", "email_wrong", "code_wrong"]
  func read(_ lang: String) { s = ask("/strings", ["lang": lang, "keys": Cekim.keys.joined(separator: ",")]) as? [String: String] ?? [:] }
  func t(_ k: String) -> String { s[k] ?? "?\(k)?" }

  // MARK: finding and tapping
  func any(_ label: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch }
  func like(_ label: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch }
  func button(_ label: String) -> XCUIElement { app.buttons.matching(NSPredicate(format: "label == %@", label)).firstMatch }
  /// The first element with this label that can really be touched (a feed keeps the next videos below the screen).
  @discardableResult func tap(_ label: String, _ wait: TimeInterval = 10, begins: Bool = false) -> Bool {
    let end = Date().addingTimeInterval(wait), q = app.descendants(matching: .any).matching(NSPredicate(format: begins ? "label BEGINSWITH %@" : "label == %@", label))
    repeat {
      let all = q.allElementsBoundByIndex.filter { $0.exists && $0.isHittable }
      if let e = all.first(where: { $0.elementType == .button }) ?? all.last { e.tap(); return true }
      Thread.sleep(forTimeInterval: 0.4)
    } while Date() < end
    return false
  }
  func start(_ lang: String) {
    app.terminate()
    let region = ["en": "en_US", "tr": "tr_TR", "es": "es_ES", "pt": "pt_BR", "fr": "fr_FR", "de": "de_DE"][lang]!
    app.launchArguments = ["-AppleLanguages", "(\(lang == "pt" ? "pt-BR" : lang))", "-AppleLocale", region]
    app.launch(); read(lang)
  }
  func go(_ path: String) { app.open(URL(string: "promovote://" + path)!); Thread.sleep(forTimeInterval: 2); if app.state != .runningForeground { app.activate() } }
  /// Cards that open by themselves: the race intro, a reminder question.
  func calm() { for k in ["z_intro_later", "not_now", "ok"] where button(t(k)).exists && button(t(k)).isHittable { button(t(k)).tap(); Thread.sleep(forTimeInterval: 1) } }
  func paste(_ f: XCUIElement, _ text: String) {
    UIPasteboard.general.string = text; f.press(forDuration: 1.2)
    let item = app.menuItems["Paste"]; if item.waitForExistence(timeout: 4) { item.tap() }
    let ask = XCUIApplication(bundleIdentifier: "com.apple.springboard").buttons["Allow Paste"]; if ask.waitForExistence(timeout: 3) { ask.tap() }
    Thread.sleep(forTimeInterval: 1)
  }
  /// Types and looks: the simulator sometimes loses letters while its keyboard comes up. A wrong text is typed again.
  func fill(_ f: XCUIElement, _ text: String, enter: Bool = false) -> Bool {
    for i in 1...4 {
      f.tap(); _ = app.keyboards.firstMatch.waitForExistence(timeout: 5); Thread.sleep(forTimeInterval: 0.8)
      if let v = f.value as? String, !v.isEmpty, v != f.placeholderValue { f.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: v.count + 2)) }
      // First at full speed, then letter by letter, then from the clipboard.
      if i == 1 { f.typeText(text) } else if i < 4 { for c in text { f.typeText(String(c)); Thread.sleep(forTimeInterval: 0.08) } } else { paste(f, text) }
      Thread.sleep(forTimeInterval: 0.4)
      if f.value as? String == text { if i > 1 { log("NOT | klavye \(i). denemede dogru yazdi") }; if enter { f.typeText("\n") }; return true }
    }
    log("NOT | alana yazilamadi: \(f.value as? String ?? "?")"); return false
  }
  func signIn(_ email: String) -> Bool {
    go("sign-in")
    let box = app.textFields[t("email")]; guard box.waitForExistence(timeout: 15) else { return false }
    guard fill(box, email), tap(t("send_code")) else { return false }
    let code = app.textFields[t("code")]; guard code.waitForExistence(timeout: 15) else { return false }
    // The local API writes the code to its log a moment later.
    var n = ""; for _ in 0..<30 { n = ask("/otp", ["email": email])["code"] as? String ?? ""; if n.count == 6 { break }; Thread.sleep(forTimeInterval: 0.5) }
    guard n.count == 6 else { log("NOT | kod yerel sunucudan gelmedi"); return false }
    guard fill(code, n) else { return false }
    // Like a person: when the app says the connection failed, the button is pressed again.
    for i in 1...3 {
      Thread.sleep(forTimeInterval: 0.5); if code.exists { let v = app.buttons.matching(NSPredicate(format: "label == %@", t("verify"))).allElementsBoundByIndex.last { $0.isHittable }; v?.tap() }
      if code.waitForNonExistence(timeout: 15) { if i > 1 { log("NOT | giris \(i). basista oldu") }; return true }
      log("NOT | giris \(i). basista olmadi: \(any(t("net_err_p")).exists ? "baglanti yazisi cikti" : "baska sebep")"); if !any(t("net_err_p")).exists { return false }
    }
    return false
  }

  // MARK: 1. smoke test, a new person
  func test1Smoke() {
    XCUIDevice.shared.orientation = .portrait
    start("en")
    let yes = button(t("will_blow_up"))
    step("acilis: akis ve tahmin dugmeleri", yes.waitForExistence(timeout: 90)); Thread.sleep(forTimeInterval: 3); shot("duman/1-acilis")
    let called = tap(t("will_blow_up"), 15) && like(t("called")).waitForExistence(timeout: 10)
    step("akista misafir tahmini", called); shot("duman/2-tahmin")

    go("duel"); calm(); let before = ask("/count", ["what": "duel"])["n"] as? Int ?? -1
    let there = like(t("d_pick")).waitForExistence(timeout: 20); Thread.sleep(forTimeInterval: 2); shot("duman/3-duello-once")
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.3)).tap()
    let picked = there && like(t("d_called")).waitForExistence(timeout: 4); shot("duman/3-duello")
    Thread.sleep(forTimeInterval: 2); let after = ask("/count", ["what": "duel"])["n"] as? Int ?? -1
    step("duello secimi", picked || after > before, "sunucudaki secim \(before) -> \(after)")

    step("e-posta ile giris", signIn("duman@example.test")); Thread.sleep(forTimeInterval: 3)
    step("kaydi bitirme", signUp()); shot("duman/4-profil")

    go("chain"); Thread.sleep(forTimeInterval: 2); calm()
    var made = false; let name = app.textFields[t("z_name")]
    if name.waitForExistence(timeout: 15) { _ = fill(name, "Test Owls", enter: true); made = any(t("tab_chain")).waitForExistence(timeout: 5); Thread.sleep(forTimeInterval: 3); go("chain?v=1"); made = any(t("z_seats_t")).waitForExistence(timeout: 12) }
    step("zincir kurma, bes koltuk", made); shot("duman/5-zincir")

    start("en"); Thread.sleep(forTimeInterval: 4); calm(); go("me")
    step("kapat ac: giris duruyor", !button(t("sign_in")).waitForExistence(timeout: 4)); shot("duman/6-kapat-ac")

    let code = ask("/invite")["code"] as? String ?? ""
    go("z/" + code); let seen = like("Early Birds").waitForExistence(timeout: 15); shot("duman/7-davet")
    step("davet baglantisi ekrani aciyor", seen && !code.isEmpty)
  }
  func signUp() -> Bool {
    go("me"); calm()
    let role = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", t("scout") + ",")).firstMatch; guard role.waitForExistence(timeout: 20) else { log("NOT | hesap turu ekrani yok"); return false }
    role.tap()
    let name = app.textFields[t("name")]; guard name.waitForExistence(timeout: 10) else { return false }
    _ = fill(name, "Smoke Test", enter: true)
    _ = fill(app.textFields[t("handle")], "smoketest", enter: true)
    // The iPhone's own compact date picker: open it, then the month and year wheels.
    let date = app.datePickers.firstMatch; guard date.waitForExistence(timeout: 5) else { log("NOT | tarih secici bulunamadi"); return false }
    (date.buttons.firstMatch.exists ? date.buttons.firstMatch : date).tap(); Thread.sleep(forTimeInterval: 1.5); shot("duman/tarih-1")
    let month = app.buttons.matching(NSPredicate(format: "label MATCHES %@", "^[A-Z][a-z]+ [0-9]{4}$")).firstMatch
    if app.pickerWheels.count < 2, month.waitForExistence(timeout: 4) { month.tap(); Thread.sleep(forTimeInterval: 1) }
    let wheels = app.pickerWheels.allElementsBoundByIndex
    if let year = wheels.last { year.adjust(toPickerWheelValue: "1990") }
    Thread.sleep(forTimeInterval: 1); shot("duman/tarih-2")
    if month.exists { month.tap(); Thread.sleep(forTimeInterval: 0.7) }
    let day = app.buttons.matching(NSPredicate(format: "label CONTAINS %@ OR label == %@", " 15", "15")).firstMatch; if day.exists && day.isHittable { day.tap() }
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.06)).tap(); Thread.sleep(forTimeInterval: 1)
    see("kayit 1 temel bilgiler dolu"); guard tap(t("next"), 8) else { log("NOT | Ileri dugmesine basilamadi"); return false }
    guard tap(t("games"), 8) else { log("NOT | ilgi alanlari adimina gecilmedi"); return false }
    app.swipeUp()
    let terms = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "I am 18")).firstMatch; if terms.waitForExistence(timeout: 4) { terms.tap() }
    see("kayit 2 ilgi alanlari dolu"); guard tap(t("create"), 8) else { log("NOT | Olustur dugmesine basilamadi"); return false }
    return button(t("create")).waitForNonExistence(timeout: 15)
  }

  // MARK: 2. the store pictures
  func test2Pictures() {
    ask("/results"); start("en"); Thread.sleep(forTimeInterval: 4); calm()
    guard signIn("nova@example.test") else { step("cekim hesabi girisi", false); return }
    Thread.sleep(forTimeInterval: 4); calm(); start("en"); Thread.sleep(forTimeInterval: 5); calm()
    for l in langs { // the results use every promo, so this picture comes before the scenes pause the others
      start(l); Thread.sleep(forTimeInterval: 3); calm(); go("me"); let title = any(t("tab_results")); _ = title.waitForExistence(timeout: 12)
      // Up until the name row is the first thing under the clock: the score stays whole.
      let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.62)); from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.515)), withVelocity: .slow, thenHoldForDuration: 0.4)
      Thread.sleep(forTimeInterval: 1); step("02 \(l)", like(t("outcome_wrong")).exists); shot("ekran/ios/\(l)/02-bilet")
    }
    for l in langs {
      ask("/scene", ["name": "akis", "lang": l]); start(l); Thread.sleep(forTimeInterval: 3); calm()
      var ok = tap(t("home_drop"), 15) && tap(t("home_new"), 6, begins: true)
      if !ok { see("01 \(l) ilk deneme"); start(l); Thread.sleep(forTimeInterval: 5); calm(); ok = tap(t("home_drop"), 15) && tap(t("home_new"), 6, begins: true) }
      let card = button(t("z_intro_later")).waitForExistence(timeout: 1.5); bright("ekran/ios/\(l)/01-akis", [CGRect(x: 0.15, y: 0.14, width: 0.7, height: 0.42)]); step("01 \(l)", ok && !card && button(t("will_blow_up")).exists)
      ask("/scene", ["name": "duello", "lang": l]); start(l); Thread.sleep(forTimeInterval: 2); calm(); go("duel"); _ = like(t("d_pick")).waitForExistence(timeout: 12); bright("ekran/ios/\(l)/03-duello", [CGRect(x: 0.1, y: 0.13, width: 0.8, height: 0.2), CGRect(x: 0.1, y: 0.59, width: 0.8, height: 0.2)]); step("03 \(l)", like(t("d_pick")).exists)
      ask("/scene", ["name": "kesfet", "lang": l]); start(l); Thread.sleep(forTimeInterval: 2); calm(); go("explore"); Thread.sleep(forTimeInterval: 3); shot("ekran/ios/\(l)/04-kesfet"); step("04 \(l)", like("Poleris").exists)
    }
    ask("/scene", ["name": "zincir", "lang": "en"])
    for l in langs { start(l); Thread.sleep(forTimeInterval: 2); calm(); go("chain?v=1"); let ok = any(t("z_seats_t")).waitForExistence(timeout: 12); Thread.sleep(forTimeInterval: 1); shot("ekran/ios/\(l)/05-zincir"); step("05 \(l)", ok && like("Mira").exists) }
  }

  // MARK: 3. after an update: the card about the name shows once (runs only when the app has that card)
  func test3NameCard() {
    read("en"); guard !t("name_card_t").isEmpty else { log("DENENMEDI | ad karti: bu surumde yok"); return }
    start("en"); let first = any(t("name_card_t")).waitForExistence(timeout: 25); shot("duman/8-ad-karti"); step("guncellemeden sonra ad karti cikiyor", first); calm()
    start("en"); step("ad karti ikinci acilista cikmiyor", !any(t("name_card_t")).waitForExistence(timeout: 15))
  }

  // MARK: 4. a new person never sees that card
  func test4NewPerson() {
    read("en"); start("en"); let feed = button(t("will_blow_up")).waitForExistence(timeout: 90)
    step("yeni kisi, ilk acilis: ad karti yok", feed && !any(t("name_card_t")).waitForExistence(timeout: 20)); calm()
    start("en"); let again = button(t("will_blow_up")).waitForExistence(timeout: 60)
    step("yeni kisi, ikinci acilis: ad karti yok", again && !any(t("name_card_t")).waitForExistence(timeout: 20)); shot("duman/9-yeni-kisi")
    // Wrong address, then a wrong code: both say what to do, here in Turkish.
    calm(); start("tr"); Thread.sleep(forTimeInterval: 4); calm(); go("sign-in"); let box = app.textFields[t("email")]; guard box.waitForExistence(timeout: 15) else { step("yanlis e-posta yazisi", false); return }
    _ = fill(box, "nova.example"); _ = tap(t("send_code")); step("yanlis e-posta yazisi", any(t("email_wrong")).waitForExistence(timeout: 6)); shot("duman/10-yanlis-eposta")
    start("tr"); Thread.sleep(forTimeInterval: 4); calm(); go("sign-in"); guard box.waitForExistence(timeout: 15), fill(box, "yeni@example.test"), tap(t("send_code")) else { step("yanlis kod yazisi", false); return }
    let code = app.textFields[t("code")]; guard code.waitForExistence(timeout: 20), fill(code, "000000") else { step("yanlis kod yazisi", false); return }
    Thread.sleep(forTimeInterval: 0.5); app.buttons.matching(NSPredicate(format: "label == %@", t("verify"))).allElementsBoundByIndex.last { $0.isHittable }?.tap()
    step("yanlis kod yazisi", any(t("code_wrong")).waitForExistence(timeout: 15)); shot("duman/11-yanlis-kod")
  }
}
