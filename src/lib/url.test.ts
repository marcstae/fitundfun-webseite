import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidHttpUrl, youtubeId } from "./url.ts";

test("youtubeId: https/embed/shorts/youtu.be", () => {
  assert.equal(youtubeId("https://www.youtube.com/watch?v=abc123XYZ12"), "abc123XYZ12");
  assert.equal(youtubeId("https://youtu.be/abc123XYZ12"), "abc123XYZ12");
  assert.equal(youtubeId("https://www.youtube.com/embed/abc123XYZ12"), "abc123XYZ12");
  assert.equal(youtubeId("https://www.youtube.com/shorts/abc123XYZ12"), "abc123XYZ12");
});

test("youtubeId: invalide URLs", () => {
  assert.equal(youtubeId("https://example.com/watch?v=abc123XYZ12"), null);
  assert.equal(youtubeId(""), null);
  assert.equal(youtubeId("keine url"), null);
});

test("isValidHttpUrl", () => {
  assert.equal(isValidHttpUrl("http://a.ch"), true);
  assert.equal(isValidHttpUrl("https://a.ch/x"), true);
  assert.equal(isValidHttpUrl("ftp://a.ch"), false);
  assert.equal(isValidHttpUrl("//a.ch"), false);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(isValidHttpUrl(""), false);
});
