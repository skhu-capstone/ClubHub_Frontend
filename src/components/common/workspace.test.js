import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let server;
const components = {};
before(async () => {
  const exports = {
    "/pages/notifications/NotificationsPage.jsx": "NotificationItem",
    "/pages/coffeeChat/ChatRoom.jsx": "MessageBubble",
    "/pages/coffeeChat/CoffeeChatPage.jsx": "RoomItem",
    "/components/card/ClubCalendar.jsx": "EventModal",
    "/pages/club/PresidentPage.jsx": "ConfirmModal",
  };
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{ name: "workspace-presentation-tests", enforce: "pre", transform(code, id) {
      const suffix = Object.keys(exports).find((key) => id.endsWith(key));
      if (suffix) return `${code}\nexport { ${exports[suffix]} };`;
    } }],
  });
  for (const [path, name] of Object.entries(exports)) components[name] = (await server.ssrLoadModule(`/src${path}`))[name];
  components.Tabs = (await server.ssrLoadModule("/src/components/common/ContentTabs.jsx")).default;
  components.AuthProvider = (await server.ssrLoadModule("/src/context/AuthContext.jsx")).AuthProvider;
});
after(async () => { await server?.close(); });

test("workspace tabs expose one selected keyboard entry and linked panels", () => {
  const html = render(h(components.Tabs, { items: [{ key: "feeds", label: "피드" }, { key: "members", label: "멤버" }, { key: "calendar", label: "캘린더" }], value: "members", label: "동아리 메뉴", idPrefix: "club-tab", panelId: "club-panel", onChange() {} }));
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/tabindex="0"/g) || []).length, 1);
  assert.equal((html.match(/aria-selected="true"/g) || []).length, 1);
  assert.match(html, /id="club-tab-members"/);
  assert.equal((html.match(/aria-controls="club-panel"/g) || []).length, 3);
});
test("notification rows preserve read status, pending state and long messages", () => {
  const notification = { type: "CLUB_EVENT_CREATED", message: "긴 일정 안내", createdAt: "2026-12-18T00:00:00Z", isRead: false };
  const html = render(h(components.NotificationItem, { notification, pending: true, onClick() {} }));
  assert.match(html, /안 읽음/);
  assert.match(html, /긴 일정 안내/);
  assert.match(html, /disabled=""/);
  assert.match(html, /aria-busy="true"/);
  assert.doesNotMatch(html, /border-l-4/);
  assert.match(render(h(components.NotificationItem, { notification: { ...notification, isRead: true } })), /읽음/);
});
test("messages retain whitespace, sender alignment and accessible action colors", () => {
  const html = render(h(components.MessageBubble, { msg: { content: "첫 줄\n둘째 줄", createdAt: "2026-12-18T00:00:00Z" }, isMine: true }));
  assert.match(html, /첫 줄\n둘째 줄/);
  assert.match(html, /whitespace-pre-wrap/);
  assert.match(html, /text-base/);
  assert.match(html, /var\(--theme-primary\)/);
});
test("room selection retains unread counts and selected state", () => {
  const client = new QueryClient();
  const storage = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => null };
  try {
    const html = render(h(QueryClientProvider, { client }, h(components.AuthProvider, null, h(MemoryRouter, null, h(components.RoomItem, { room: { targetUserName: "학우", lastMessage: "마지막 메시지", unreadCount: 102 }, isActive: true, onClick() {} })))));
    assert.match(html, /aria-pressed="true"/);
    assert.match(html, /99\+/);
    assert.match(html, /마지막 메시지/);
  } finally {
    if (storage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = storage;
    client.clear();
  }
});
test("event form keeps date constraints, native labels and pending controls", () => {
  const html = render(h(components.EventModal, { mode: "edit", form: { title: "당일 행사", start: "2026-12-18", end: "2026-12-18", description: "메모", location: "교내" }, onChange() {}, onClose() {}, onDelete() {}, onSubmit() {}, isSubmitting: true }));
  assert.match(html, /<dialog/);
  assert.match(html, /min="2026-12-18"/);
  assert.match(html, /maxLength="50"|maxlength="50"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /disabled=""/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, target] of html.matchAll(/\bfor="([^"]+)"/g)) assert.ok(ids.includes(target));
});
test("destructive confirmation preserves initial cancel focus and disables pending actions", () => {
  const html = render(h(components.ConfirmModal, { title: "멤버 내보내기", description: "되돌릴 수 없습니다.", confirmText: "내보내기", danger: true, isPending: true, onConfirm() {}, onClose() {} }));
  assert.match(html, /data-dialog-initial-focus/);
  assert.match(html, /ui-button-danger/);
  assert.equal((html.match(/disabled=""/g) || []).length, 2);
});
