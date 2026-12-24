// Run: node --test apps/mobile/tests/upload-path.test.mjs
// Profile photo fix 2026-12-13: photos never uploaded live (0 avatars, 0 banners). Photos now use the same path as
// videos (FileSystem.uploadAsync from disk), a file that cannot be read stops before the request, errors are translated.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const api = src("lib/api.ts");
const fn = (name) => { const a = api.indexOf(`async function ${name}(`); return api.slice(a, api.indexOf("\n}\n", a)); };

test("photo and video uploads share sendFile; no Blob body from fetch(file) on phones", () => {
  assert.match(fn("uploadMedia"), /sendFile\('POST', `\/v1\/me\/media\?kind=\$\{kind\}`, uri, 'image\/jpeg'\)/);
  assert.match(fn("uploadFile"), /sendFile\('PUT', path, uri, type\)/);
  const send = fn("sendFile");
  assert.match(send, /FileSystem\.createUploadTask\(API_URL \+ path, uri, \{\s*httpMethod: method, uploadType: FileSystem\.FileSystemUploadType\.BINARY_CONTENT/);
  // fetch(uri) only on the web, and only after checking the read worked.
  const web = send.slice(send.indexOf("if (Platform.OS === 'web')"), send.indexOf("const info"));
  assert.match(web, /src && src\.ok/);
  assert.match(web, /!blob \|\| !blob\.size/);
  assert.equal((send.match(/fetch\(uri\)/g) || []).length, 1);
  assert.match(send, /getInfoAsync\(uri\)[\s\S]*FILE_UNREADABLE/);
});

test("upload errors are shown in the app language", () => {
  assert.match(src("app/edit-profile.tsx"), /setPhotoErr\(t\(uploadErrorKey\(e, 'photo'\)\)\)/);
  assert.match(src("app/upload.tsx"), /uploadErrorKey\(e, 'video'\)/);
  const i18n = src("lib/i18n.ts");
  for (const key of ["photo_bad_type", "photo_too_large", "photo_unreadable", "up_bad_video", "up_unreadable", "upload_offline", "up_poster_missing"]) {
    assert.equal((i18n.match(new RegExp(`\\b${key}:`, "g")) || []).length, 6, `${key} in all 6 languages`);
  }
});

test("uploadErrorKey maps server codes", async () => {
  // The mapping is small and pure; check it as text so the test needs no React Native.
  const body = api.slice(api.indexOf("export function uploadErrorKey"), api.indexOf("\n}\n", api.indexOf("export function uploadErrorKey")));
  for (const [code, key] of [["bad_type", "photo_bad_type"], ["too_large", "photo_too_large"], ["bad_type", "up_bad_video"], ["too_large", "up_big"]]) {
    assert.match(body, new RegExp(`code === '${code}'\\) return '${key}'`));
  }
  assert.match(body, /code === FILE_UNREADABLE \|\| code === 'empty'\) return 'photo_unreadable'/);
});

// Mac test 2026-12-13 round 2: Y9 (iOS spinner forever with the server down) and Y5 (iOS promo without a poster).
test("phone uploads use a FOREGROUND session and a stall timer that cancels the task", () => {
  const send = fn("sendFile");
  assert.match(send, /sessionType: FileSystem\.FileSystemSessionType\.FOREGROUND/);
  assert.match(send, /task\.cancelAsync\(\)/);
  assert.match(send, /\(\) => arm\(\)\)/, "progress restarts the timer");
  assert.match(send, /UPLOAD_TIMEOUT/);
  assert.match(send, /NETWORK_FAILED/);
  assert.doesNotMatch(send, /FileSystem\.uploadAsync\(/, "the plain call defaults to the BACKGROUND session on iOS");
  assert.match(api, /export function uploadStallMs\(bytes: number\): number \{ return bytes > 5 \* 1024 \* 1024 \? 45000 : 20000; \}/);
  assert.match(api, /code === UPLOAD_TIMEOUT \|\| code === NETWORK_FAILED\) return 'upload_offline'/);
});

test("the poster waits for the player before taking the first frame, and a missing poster is never silent", () => {
  const up = src("app/upload.tsx");
  const make = up.slice(up.indexOf("const makePoster"), up.indexOf("const noQuota"));
  assert.ok(make.indexOf("await waitReady(p, 10000)") > 0 && make.indexOf("await waitReady(p, 10000)") < make.indexOf("generateThumbnailsAsync"));
  assert.match(up, /function waitReady[\s\S]*'statusChange'[\s\S]*readyToPlay[\s\S]*if \(p\.status === 'readyToPlay'\) done\(true\);/);
  assert.doesNotMatch(up, /uploadPromoPoster\([^)]*\)\.catch\(\(\) => \{\}\)/);
  assert.match(up, /api\.event\(poster\.uri \? 'poster_upload_failed' : 'poster_make_failed'\)/);
  assert.match(up, /posterMissing \? <Text[^>]*>\{t\('up_poster_missing'\)\}/);
  const server = readFileSync(new URL("../../../services/api/src/index.js", import.meta.url), "utf8");
  assert.match(server, /"poster_make_failed", "poster_upload_failed"[,\]]/);
});

test("photo errors show at the top of Edit profile, next to the photos", () => {
  const ep = src("app/edit-profile.tsx");
  const top = ep.indexOf("{photoErr ?"), banner = ep.indexOf("pick('banner')}"), save = ep.indexOf("t('save_changes')");
  assert.ok(top > 0 && top < banner && top < save, "error line sits above the photo pickers");
});

// 1.1.1 (2026-12-13): Android App Links for chain invites and the rules page in the app language.
test("Android opens promovote.com/z/<code> invites in the app (autoVerify) and the rules link carries ?lang=", () => {
  const app = JSON.parse(readFileSync(new URL("../app.json", import.meta.url), "utf8")).expo;
  const f = app.android.intentFilters?.[0];
  assert.equal(f?.autoVerify, true);
  assert.deepEqual(f.data, [{ scheme: "https", host: "promovote.com", pathPrefix: "/z/" }, { scheme: "https", host: "promovote.com", path: "/zincir" }]);
  assert.match(src("app/zincir.tsx"), /toChainTab\(\{ fromLinkScreen: true \}\)/);
  assert.deepEqual(f.category, ["BROWSABLE", "DEFAULT"]);
  assert.match(src("app/(tabs)/chain.tsx"), /const RULES_URL = `https:\/\/promovote\.com\/zincir-kurallar\?lang=\$\{lang\}`/);
  assert.doesNotMatch(src("app/(tabs)/chain.tsx"), /openBrowserAsync\('https:\/\/promovote\.com\/zincir-kurallar'\)/);
});
