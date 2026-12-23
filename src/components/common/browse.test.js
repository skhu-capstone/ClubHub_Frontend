import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

let server;
const components = {};
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true, include: [] } });
  for (const [name, path] of Object.entries({ Coffee: "card/CoffeeChatCard", Feed: "card/FeedCard", Collabo: "card/CollaboCard", User: "card/CoffeeChatListCard", Pagination: "common/ListPagination", Search: "common/SearchField", State: "common/BrowseState" })) {
    components[name] = (await server.ssrLoadModule(`/src/components/${path}.jsx`)).default;
  }
});
after(async () => { await server?.close(); });
const render = (name, props) => renderToStaticMarkup(h(MemoryRouter, null, h(components[name], props)));

test("coffee cards preserve profile links and Korean meeting labels", () => {
  const html = render("Coffee", { id: 3, name: "긴 이름의 학우", interestTopics: "프론트엔드와 디자인", meetingType: "OFFLINE", compact: true });
  assert.match(html, /href="\/coffee-chat\/profile\/3"/);
  assert.match(html, /긴 이름의 학우/);
  assert.match(html, /대면/);
  assert.doesNotMatch(html, /<button/);
});
test("coffee cards distinguish labelled facts and truncate the introduction before the profile action", () => {
  const introduction = "함께 웹 프로젝트를 만들고 공부할 학우를 찾고 있습니다.";
  const html = render("Coffee", { id: 3, name: "학우", interestTopics: "웹 개발", meetingType: "ONLINE", headline: introduction, compact: true });
  assert.match(html, /<dt[^>]*>관심 분야<\/dt>/);
  assert.match(html, /<dt[^>]*>미팅 방식<\/dt>/);
  assert.match(html, /truncate/);
  assert.match(html, /items-start text-left/);
  assert.ok(html.indexOf("미팅 방식") < html.indexOf('title="' + introduction));
  assert.ok(html.indexOf('title="' + introduction) < html.indexOf("프로필 보기"));
  assert.match(render("Coffee", { id: 4, headline: null }), /아직 한 줄 소개가 없습니다/);
});
test("feed cards retain both route shapes, notices and text-only posts", () => {
  const html = render("Feed", { id: 28, clubId: 4, author: "작성자", content: "요약", postType: "NOTICE" });
  assert.match(html, /href="\/clubs\/4\/posts\/28"/);
  assert.match(html, /공지/);
  assert.doesNotMatch(html, /<img/);
  assert.match(render("Feed", { id: 28, content: null, author: null }), /href="\/club\/posts\/28"/);
  assert.match(render("Feed", { id: 28, image: "https://example.test/photo.png" }), /loading="lazy"/);
});
test("recruitment cards keep type-specific destinations without fabricated countdowns", () => {
  const html = render("Collabo", { id: 9, type: "project", title: "함께할 팀원" });
  assert.match(html, /href="\/cooperation\/project\/9"/);
  assert.match(html, /마감일 미정/);
  assert.doesNotMatch(html, /D-00/);
  assert.match(render("Collabo", { id: 7, type: "club", dDay: "D-3", deadline: "2027-01-01" }), /D-3/);
});
test("memberships retain every full club name with Korean roles", () => {
  const html = render("User", { name: "학우", to: "/coffee-chat/profile/3", clubs: [{ clubId: 1, clubName: "긴 이름의 동아리", role: "PRESIDENT" }, "다른 동아리 / STAFF", { clubId: 3, clubName: "세 번째 동아리", role: "MEMBER" }] });
  for (const text of ["긴 이름의 동아리", "다른 동아리", "대표", "운영진", "부원"]) assert.ok(html.includes(text));
  assert.doesNotMatch(html, /truncate|PRESIDENT|STAFF|MEMBER/);
  assert.match(render("User", { disabled: true, to: "/coffee-chat/profile/0" }), /disabled=""/);
});
test("pagination handles empty, known and unknown totals accessibly", () => {
  assert.equal(render("Pagination", { page: 1, totalPages: 0 }), "");
  const html = render("Pagination", { page: 2, totalPages: 3, pageNumbers: [1, 2, 3], onChange() {} });
  assert.match(html, /aria-current="page"/);
  assert.match(html, /ui-button-icon/);
  assert.match(render("Pagination", { page: 1, hasNext: true, onChange() {} }), /1 페이지/);
});
test("search has a named input, submit button and exactly one reset", () => {
  const html = render("Search", { value: "검색어", label: "학우 검색", onChange() {}, onSubmit() {}, onReset() {}, canReset: true });
  assert.match(html, /aria-label="학우 검색"/);
  assert.equal((html.match(/aria-label="검색 초기화"/g) || []).length, 1);
  assert.match(html, /type="submit"/);
  assert.match(html, /type="text"/);
});
test("loading, error and empty states expose distinct announcements and retry", () => {
  assert.match(render("State", { loading: true }), /aria-busy="true"/);
  const error = render("State", { error: "연결 실패", onRetry() {} });
  assert.match(error, /role="alert"/);
  assert.match(error, /다시 시도/);
  assert.match(render("State", { title: "아직 없습니다" }), /role="status"/);
});
