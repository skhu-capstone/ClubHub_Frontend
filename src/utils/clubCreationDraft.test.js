import test from "node:test";
import assert from "node:assert/strict";
import { readClubCreationDraft, saveClubCreationDraft, clearClubCreationDraft } from "./clubCreationDraft.js";

function storage() {
  const entries = new Map();
  return { entries, getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value), removeItem: (key) => entries.delete(key) };
}

test("club draft keeps text and selected file across same-tab navigation and isolates accounts", () => {
  const store = storage();
  const file = new File(["image"], "club.png", { type: "image/png" });
  const form = { clubName: "개발 동아리", contact: "contact@example.test" };
  saveClubCreationDraft("draft-user-a", form, file, store);
  form.clubName = "다른 이름";
  const draft = readClubCreationDraft("draft-user-a", store);
  assert.equal(draft.form.clubName, "개발 동아리");
  assert.equal(draft.file, file);
  assert.equal(readClubCreationDraft("draft-user-b", store), null);
  assert.doesNotMatch([...store.entries.values()][0], /club\.png|image\/png/);
  clearClubCreationDraft("draft-user-a", store);
});

test("reload restores text and flags the missing file without serializing image bytes", async () => {
  const store = storage();
  saveClubCreationDraft("draft-reload", { clubName: "복원", category: "학술" }, new File(["image"], "club.png"), store);
  const reloaded = await import("./clubCreationDraft.js?reload-test");
  const draft = reloaded.readClubCreationDraft("draft-reload", store);
  assert.equal(draft.form.clubName, "복원");
  assert.equal(draft.form.category, "학술");
  assert.equal(draft.form.contact, "");
  assert.equal(draft.file, null);
  assert.equal(draft.hadImage, true);
  clearClubCreationDraft("draft-reload", store);
});

test("successful creation or explicit discard clears both memory and session draft", () => {
  const store = storage();
  saveClubCreationDraft("draft-clear", { clubName: "완료" }, null, store);
  clearClubCreationDraft("draft-clear", store);
  assert.equal(readClubCreationDraft("draft-clear", store), null);
  assert.equal(store.entries.size, 0);
});

test("corrupt storage is ignored and storage failures retain same-tab recovery", () => {
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("full"); }, removeItem() { throw new Error("blocked"); } };
  assert.equal(readClubCreationDraft("draft-corrupt", { getItem: () => "not json" }), null);
  assert.equal(readClubCreationDraft("draft-blocked", broken), null);
  saveClubCreationDraft("draft-blocked", { clubName: "메모리 복원" }, null, broken);
  assert.equal(readClubCreationDraft("draft-blocked", broken).form.clubName, "메모리 복원");
  clearClubCreationDraft("draft-blocked", broken);
  assert.equal(readClubCreationDraft("draft-blocked", broken), null);
  saveClubCreationDraft("", { clubName: "익명" }, null, broken);
  assert.equal(readClubCreationDraft("", broken), null);
});
