import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

let server, carousel, modal, profile, feedback, routeContent, recruitmentError, clubCreation, recruitment;
before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
    // Expose local presentation components only inside this test's module graph.
    plugins: [{ name: "detail-test-exports", enforce: "pre", transform(code, id) {
      if (id.endsWith("/pages/club/ClubPostDetail.jsx")) return `${code}\nexport { ImageCarousel };`;
      if (id.endsWith("/pages/cooperation/CooperationPage.jsx")) return `${code}\nexport { CreateProjectModal };`;
      if (id.endsWith("/pages/cooperation/PostDetailPage.jsx")) return `${code}\nexport { ErrorView };`;
      if (id.endsWith("/pages/cooperation/RecruitmentDetail.jsx")) return `${code}\nexport { deadlineBadge };`;
      if (id.endsWith("/pages/club/ClubCreationPage.jsx")) return `${code}\nexport { ClubCreationForm };`;
    } }],
  });
  carousel = (await server.ssrLoadModule("/src/pages/club/ClubPostDetail.jsx")).ImageCarousel;
  modal = (await server.ssrLoadModule("/src/pages/cooperation/CooperationPage.jsx")).CreateProjectModal;
  profile = (await server.ssrLoadModule("/src/components/card/MyPageCard.jsx")).default;
  feedback = (await server.ssrLoadModule("/src/components/common/FormFeedback.jsx")).default;
  routeContent = (await server.ssrLoadModule("/src/components/common/RouteContent.jsx")).default;
  recruitmentError = (await server.ssrLoadModule("/src/pages/cooperation/PostDetailPage.jsx")).ErrorView;
  recruitment = await server.ssrLoadModule("/src/pages/cooperation/RecruitmentDetail.jsx");
  clubCreation = (await server.ssrLoadModule("/src/pages/club/ClubCreationPage.jsx")).ClubCreationForm;
});
after(async () => { await server?.close(); });

test("recruitment badges change at midnight in Seoul", () => {
  const badge = deadline => recruitment.deadlineBadge({ deadline }, new Date("2026-12-21T15:00:00Z"));
  assert.equal(badge("2026-12-21").label, "모집 마감");
  assert.equal(badge("2026-12-22").label, "오늘 마감");
  assert.match(badge("2026-12-25").color, /warning/);
  assert.match(badge("2026-12-26").color, /accent/);
  assert.equal(badge(null).label, "마감일 미정");
});

test("both recruitment details lead with content and retain compact facts, owner actions and attachments", () => {
  for (const type of ["club", "project"]) {
    const html = render(h(recruitment.default, { type, post: { title: "모집 제목", content: "본문 첫 줄\n본문 둘째 줄", clubName: "모집 동아리", writerName: "작성자", writerStack: "개발", contestName: "대회명 전체", contestDate: "2027-01-10", positions: "프론트엔드 개발자", deadline: "2027-01-01", imageUrl: "https://example.test/post.png" }, actions: h("button", null, "작성자 수정"), onContact() {} }));
    assert.ok(html.indexOf("모집 제목") < html.indexOf("작성자 수정"));
    assert.ok(html.indexOf("작성자 수정") < html.indexOf("본문 첫 줄"));
    assert.ok(html.indexOf("본문 첫 줄") < html.indexOf("<figure"));
    assert.ok(html.indexOf("<figure") < html.indexOf('id="recruitment-info-title"'));
    assert.match(html, /src="https:\/\/example.test\/post.png"/);
    assert.match(html, /md:grid-cols-2/);
    assert.match(html, /모집 마감일/);
    assert.match(html, type === "club" ? /대회명 전체/ : /프론트엔드 개발자/);
    assert.match(html, /문의하기/);
    assert.doesNotMatch(html, /line-clamp|truncate/);
    assert.doesNotMatch(html, /뒤로가기|돌아가기/);
  }
});

test("both recruitment types keep their own facts after the description and preserve contact restrictions", () => {
  const post = { title: "제목", clubName: "개발부", writerName: "김민수", writerStack: "서버",
    positions: "디자인 1명", contestName: "공모전", content: "상세 설명" };
  const club = render(h(recruitment.default, { type: "club", post }));
  const project = render(h(recruitment.default, { type: "project", post, isOwnPost: true, contactDisabled: true }));
  assert.match(club, /개발부 · 김민수.*협업 상세 내용.*상세 설명.*공모전/s);
  assert.doesNotMatch(club, /모집 구성/);
  assert.match(project, /김민수 · 서버.*프로젝트 소개.*상세 설명.*디자인 1명/s);
  assert.doesNotMatch(project, /대회명/);
  assert.match(project, /disabled=.*문의하기/s);
});

test("five attachments start on the first image, retain natural ratio and expose every selector", () => {
  const images = Array.from({ length: 5 }, (_, i) => `https://example.test/${i + 1}.png`);
  const html = render(h(carousel, { images }));
  assert.match(html, /src="https:\/\/example.test\/1.png"/);
  assert.match(html, /h-auto w-full/);
  assert.match(html, /aria-label="다음 이미지"/);
  assert.match(html, /aria-label="이미지 5 보기"/);
  assert.equal((html.match(/aria-label="이미지 \d 보기"/g) || []).length, 5);
  assert.doesNotMatch(html, /object-cover/);
});
test("posts without attachments stay text-only and invalid protocols are ignored", () => {
  assert.equal(render(h(carousel, { images: [] })), "");
  assert.equal(render(h(carousel, { images: ["javascript:alert(1)"] })), "");
});
test("recruitment dialog has unique label targets, a native dialog and named cancel controls", () => {
  const html = render(h(MemoryRouter, null, h(modal, { onClose() {}, onSuccess() {} })));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, target] of html.matchAll(/\bfor="([^"]+)"/g)) assert.ok(ids.includes(target), target);
  assert.match(html, /<dialog/);
  assert.match(html, /aria-labelledby="project-recruitment-heading"/);
  assert.match(html, /aria-label="작성 취소"/);
  assert.match(html, /type="submit"/);
});
test("plain profile summary retains full club names without changing the default account card", () => {
  const props = { name: "학우", clubName: [{ clubName: "아주 긴 동아리 이름", role: "PRESIDENT" }, { clubName: "두 번째 동아리", role: "STAFF" }] };
  const html = render(h(profile, { ...props, plain: true }));
  assert.match(html, /아주 긴 동아리 이름/);
  assert.match(html, /두 번째 동아리/);
  assert.match(html, /대표/);
  assert.doesNotMatch(html, /truncate/);
  assert.match(render(h(profile, props)), /rounded-xl/);
});
test("form feedback exposes a focusable error summary and no empty alert", () => {
  assert.equal(render(h(feedback, { message: "" })), "");
  const html = render(h(feedback, { message: "저장하지 못했습니다.", id: "save-error" }));
  assert.match(html, /tabindex="-1"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /id="save-error"/);
});
test("compact account summary retains long identity and every club without clipping", () => {
  const html = render(h(profile, { compact: true, name: "아주 긴 사용자 이름", email: "long-account@university.example", clubName: [{ clubName: "아주 긴 동아리 이름 전체", role: "PRESIDENT" }, { clubName: "두 번째 동아리", role: "STAFF" }] }));
  assert.match(html, /아주 긴 동아리 이름 전체/);
  assert.match(html, /두 번째 동아리/);
  assert.match(html, /대표/);
  assert.match(html, /운영진/);
  assert.match(html, /overflow-wrap:anywhere/);
  assert.doesNotMatch(html, /truncate|overflow-hidden|shadow-/);
});
test("route content provides a unique focusable skip target without nesting landmarks", () => {
  const html = render(h(MemoryRouter, null, h(routeContent, null, h("main", null, h("h1", null, "페이지")))));
  assert.equal((html.match(/id="main-content"/g) || []).length, 1);
  assert.match(html, /tabindex="-1" aria-label="본문"/);
  assert.equal((html.match(/<main/g) || []).length, 1);
  const app = readFileSync(new URL("../../App.jsx", import.meta.url), "utf8");
  assert.match(app, /href="#main-content"/);
});
test("account image picker remains keyboard reachable and upload policy is unchanged", () => {
  const source = readFileSync(new URL("../../pages/myPage/MyPage.jsx", import.meta.url), "utf8");
  assert.match(source, /MAX_PROFILE_IMAGE_SIZE = 20 \* 1024 \* 1024/);
  assert.match(source, /aria-label="커피챗 프로필 이미지 변경"/);
  assert.doesNotMatch(source, /className="hidden"/);
  assert.match(source, /relative h-11 w-16/);
});
test("post upload limits remain five images, twenty MiB each and multi-file selection", () => {
  const create = readFileSync(new URL("../../pages/club/ClubPostCreatePage.jsx", import.meta.url), "utf8");
  const edit = readFileSync(new URL("../../pages/club/ClubPostDetail.jsx", import.meta.url), "utf8");
  assert.match(create, /MAX_IMAGE_COUNT = 5/);
  assert.match(create, /MAX_IMAGE_SIZE = 20 \* 1024 \* 1024/);
  assert.match(edit, /MAX_POST_IMAGE_COUNT = 5/);
  assert.match(edit, /MAX_POST_IMAGE_SIZE = 20 \* 1024 \* 1024/);
  assert.match(create, /accept="image\/png, image\/jpeg" multiple/);
  assert.match(edit, /multiple/);
});
test("detail failures retain direct retry without return buttons", () => {
  const retry = render(h(recruitmentError, { message: "조회 실패", onRetry() {} }));
  assert.match(retry, /다시 시도/);
  assert.doesNotMatch(retry, /돌아가기|뒤로가기/);
  assert.match(retry, /role="alert"/);
  assert.doesNotMatch(render(h(recruitmentError, { message: "잘못된 접근" })), /다시 시도|돌아가기|뒤로가기/);
});
test("club creation has an explicit non-submit exit and keeps its submit action", () => {
  const html = render(h(MemoryRouter, null, h(clubCreation, { account: "ssr-draft-account" })));
  assert.match(html, /<button[^>]*type="button"[^>]*>취소<\/button>/);
  assert.match(html, /type="submit"/);
  assert.match(html, /동아리 생성하기/);
});
test("page-local sorting, chat retry and image focus affordances remain explicit", () => {
  const feed = readFileSync(new URL("../../pages/club/ClubPostPage.jsx", import.meta.url), "utf8");
  assert.match(feed, /현재 페이지 내 정렬/);
  assert.match(feed, /aria-describedby="feed-sort-help"/);
  assert.doesNotMatch(feed.match(/function handleSortChange\([\s\S]*?\n {2}\}/)[0], /setPage/);
  const chat = readFileSync(new URL("../../pages/coffeeChat/CoffeeChatPage.jsx", import.meta.url), "utf8");
  assert.match(chat, /\[targetRoomId, retryCount\]/);
  assert.match(chat, /setRetryCount\(\(count\) => count \+ 1\)/);
  assert.match(chat, /return \(\) => controller.abort\(\)/);
  const president = readFileSync(new URL("../../pages/club/PresidentPage.jsx", import.meta.url), "utf8");
  assert.match(president, /<label className=\{`[^`]*focus-within:outline-theme-focus[^`]*`\}>/);
});

test("contextual return controls are absent while content navigation and mobile room switching remain", () => {
  const paths = ["club/ClubDetailPage", "club/ClubPostDetail", "club/ClubPostCreatePage", "club/ClubMainPage", "club/PresidentPage", "cooperation/PostDetailPage", "cooperation/RecruitmentDetail", "coffeeChat/CoffeeChatProfilePage", "coffeeChat/ChatRoom", "notifications/NotificationEventPage"];
  for (const path of paths) {
    const source = readFileSync(new URL(`../../pages/${path}.jsx`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /돌아가기|뒤로가기|목록으로/, path);
  }
  const header = readFileSync(new URL("./Header.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(header, /handlePostBack|isClubPostDetail|ArrowLeft/);
  assert.match(header, /홈으로 이동/);
  const chat = readFileSync(new URL("../../pages/coffeeChat/CoffeeChatPage.jsx", import.meta.url), "utf8");
  assert.match(chat, /<select id="mobile-chat-room"/);
  assert.match(chat, /if \(room\) handleSelectRoom\(room\)/);
  const pagination = readFileSync(new URL("./ListPagination.jsx", import.meta.url), "utf8");
  assert.match(pagination, /이전 페이지/);
});
