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
  assert.match(send, /FileSystem\.uploadAsync\(API_URL \+ path, uri, \{ httpMethod: method, uploadType: FileSystem\.FileSystemUploadType\.BINARY_CONTENT/);
  // fetch(uri) only on the web, and only after checking the read worked.
  const web = send.slice(send.indexOf("if (Platform.OS === 'web')"), send.indexOf("const info"));
  assert.match(web, /src && src\.ok/);
  assert.match(web, /!blob \|\| !blob\.size/);
  assert.equal((send.match(/fetch\(uri\)/g) || []).length, 1);
  assert.match(send, /getInfoAsync\(uri\)[\s\S]*FILE_UNREADABLE/);
});

test("upload errors are shown in the app language", () => {
  assert.match(src("app/edit-profile.tsx"), /setErr\(t\(uploadErrorKey\(e, 'photo'\)\)\)/);
  assert.match(src("app/upload.tsx"), /uploadErrorKey\(e, 'video'\)/);
  const i18n = src("lib/i18n.ts");
  for (const key of ["photo_bad_type", "photo_too_large", "photo_unreadable", "up_bad_video", "up_unreadable"]) {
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
