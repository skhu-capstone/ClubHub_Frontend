import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { legalDocuments } from "./legalDocuments.js";

let server;
let Layout;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", optimizeDeps: { noDiscovery: true, include: [] } });
  Layout = (await server.ssrLoadModule("/src/pages/legal/LegalLayout.jsx")).default;
});
after(async () => { await server?.close(); });

for (const [type, document] of Object.entries(legalDocuments)) {
  test(`${type}: preview is explicit and every contents link has a unique section target`, () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [type === "terms" ? "/terms" : "/privacy"] }, createElement(Layout, { type, document })));
    if (document.isPreview) assert.match(html, /정식 약관이 아닌 예시 문서입니다/);
    else {
      assert.doesNotMatch(html, /예시 문서|더미 내용|디자인 검토용|ClubHub(?!b)/);
      assert.match(html, /clubhubb.noreply@gmail.com/);
      assert.match(html, /2027년 1월 1일/);
    }
    if (type === "terms") {
      assert.match(html, /ClubHubb에 오신 것을 환영합니다/);
      assert.equal(document.sections.length, 12);
      const community = document.sections.find((section) => section.id === "community");
      assert.equal(community.items.length, 9);
      assert.ok(html.indexOf(community.items[8]) < html.indexOf(community.closingParagraphs[0]));
      assert.match(html, /생성 및 가입, 동아리 정보 조회/);
      assert.doesNotMatch(html, /관리하고,|안내하고,|나가며,|해야 하며,/);
    }
    assert.match(html, /시행일/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
    assert.match(html, /<details/);
    assert.match(html, /<summary/);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const section of document.sections) {
      assert.ok(ids.includes(section.id));
      assert.ok(html.includes(`href="#${section.id}"`));
    }
    if (type === "privacy") {
      assert.equal(document.sections.length, 11);
      assert.equal((html.match(/<table\b/g) || []).length, 3);
      assert.match(html, /미확정 항목 포함/);
      assert.match(html, /실제 구현 항목 확인 필요/);
      assert.doesNotMatch(html, /이거 정해야합니당|입력받거나,|관리하며,|처리하고,/);
      assert.match(html, /Google 계정 이메일, 이름, 프로필 이미지 URL/);
      assert.match(html, /본 개인정보 처리방침은 2027.1.1 부터 적용됩니다/);
      const retention = document.sections.find((section) => section.id === "retention");
      assert.equal(retention.blocks.find((block) => block.type === "table").rows.length, 10);
      const purposes = document.sections.find((section) => section.id === "purposes");
      assert.equal(purposes.blocks.filter((block) => block.type === "heading").length, 5);
      assert.match(html, /<caption/);
      assert.match(html, /scope="col"/);
      assert.match(html, /scope="row"/);
    }
  });
}

test("legal routes remain outside authentication and verification guards and footer links resolve", () => {
  const app = readFileSync(new URL("../../App.jsx", import.meta.url), "utf8");
  const footer = readFileSync(new URL("../../components/common/Footer.jsx", import.meta.url), "utf8");
  const guard = app.indexOf("<Route element={<VerifiedRoute");
  for (const route of ["/terms", "/privacy"]) {
    assert.ok(app.indexOf(`page("${route}"`) > 0);
    assert.ok(app.indexOf(`page("${route}"`) < guard);
    assert.ok(footer.includes(`to="${route}"`));
  }
});
