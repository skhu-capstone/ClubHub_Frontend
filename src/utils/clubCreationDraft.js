const drafts = new Map();
const fields = ["clubName", "category", "shortDescription", "detailDescription", "regularMeetingTime", "activityLocation", "contact"];
const keyFor = (account) => `clubhub:club-create-draft:${account}`;

function session() {
  try { return globalThis.sessionStorage; } catch { return null; }
}

export function readClubCreationDraft(account, storage = session()) {
  if (!account) return null;
  if (drafts.has(account)) return drafts.get(account);
  try {
    const saved = JSON.parse(storage?.getItem(keyFor(account)) ?? "null");
    if (saved?.version !== 1 || !saved.form || typeof saved.form !== "object") return null;
    const form = Object.fromEntries(fields.map((field) => [field, typeof saved.form[field] === "string" ? saved.form[field] : ""]));
    return { form, file: null, hadImage: saved.hadImage === true };
  } catch { return null; }
}

export function saveClubCreationDraft(account, form, file, storage = session()) {
  if (!account) return;
  const draft = { form: { ...form }, file, hadImage: !!file };
  drafts.set(account, draft);
  // Keep File objects in memory only; session storage holds text, not image data.
  try { storage?.setItem(keyFor(account), JSON.stringify({ version: 1, form: draft.form, hadImage: draft.hadImage })); } catch { /* Memory still protects same-tab navigation. */ }
}

export function clearClubCreationDraft(account, storage = session()) {
  drafts.delete(account);
  try { storage?.removeItem(keyFor(account)); } catch { /* Storage may be unavailable. */ }
}
