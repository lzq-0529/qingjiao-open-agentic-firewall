import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SIDEBAR_PAGE_SIZE,
  fileAddressHint,
  filterSidebarDocs,
  paginateSidebarDocs,
  groupSidebarEntries,
  sidebarFolder,
} from "./sidebar-file-list-model.js";

const SAMPLE_DOCS = Array.from({ length: 19 }, (_, idx) => ({
  id: `doc-${idx + 1}`,
  name: idx % 2 === 0 ? `股权转让协议_${idx + 1}.docx` : `财务尽调报告_${idx + 1}.pdf`,
  parent_id: idx === 3 ? "parent-99" : null,
  sourceFile: {
    name: `source_${idx + 1}`,
    restoredName: idx === 5 ? "特殊还原稿_A.docx" : "",
  },
}));

test("filterSidebarDocs filters by file name, restoredName, or parent document name while preserving original 1-based index", () => {
  const all = filterSidebarDocs(SAMPLE_DOCS, "");
  assert.equal(all.length, 19);
  assert.equal(all[0].originalIndex, 1);
  assert.equal(all[18].originalIndex, 19);

  const byKeyword = filterSidebarDocs(SAMPLE_DOCS, "尽调报告");
  assert.equal(byKeyword.length, 9);
  assert.equal(byKeyword[0].doc.id, "doc-2");
  assert.equal(byKeyword[0].originalIndex, 2);

  const byRestored = filterSidebarDocs(SAMPLE_DOCS, "特殊还原稿_a");
  assert.equal(byRestored.length, 1);
  assert.equal(byRestored[0].doc.id, "doc-6");
  assert.equal(byRestored[0].originalIndex, 6);

  const byParent = filterSidebarDocs(SAMPLE_DOCS, "母本合同", { "parent-99": "核心母本合同.docx" });
  assert.equal(byParent.length, 1);
  assert.equal(byParent[0].doc.id, "doc-4");
  assert.equal(byParent[0].originalIndex, 4);
});

test("paginateSidebarDocs slices items accurately and clamps out-of-range pages", () => {
  const entries = filterSidebarDocs(SAMPLE_DOCS, "");
  assert.equal(DEFAULT_SIDEBAR_PAGE_SIZE, 10);

  const page1 = paginateSidebarDocs(entries, 1);
  assert.equal(page1.total, 19);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.page, 1);
  assert.equal(page1.items.length, 10);
  assert.equal(page1.items[0].originalIndex, 1);
  assert.equal(page1.items[9].originalIndex, 10);

  const page2 = paginateSidebarDocs(entries, 99);
  assert.equal(page2.page, 2);
  assert.equal(page2.items.length, 9);
  assert.equal(page2.items[0].originalIndex, 11);
  assert.equal(page2.items[8].originalIndex, 19);

  const empty = paginateSidebarDocs([], 2);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.items.length, 0);
});

test("fileAddressHint never invents a source path from the app storage root", () => {
  const hint = fileAddressHint(
    { id: "real-id-1", name: "测试_还原.docx", parent_id: "p1", sourceFile: { restoredName: "测试_还原.docx" } },
    { p1: "原合同.docx" },
    "~/Desktop/uploads",
  );
  assert.equal(hint, "测试_还原.docx · 来自 原合同.docx");
});

test("native folder identity distinguishes same-named roots and keeps nested directories", () => {
  const doc = (id, root, relative) => ({ id, name: relative.split("/").pop(), sourceFile: { localSource: { root_path: root, root_label: "合同", directory: `${root}/客户`, relative_path: relative } } });
  const first = doc("a", "/Users/a/合同", "客户/a.docx");
  const second = doc("b", "/Users/b/合同", "客户/b.docx");
  const third = doc("c", "/Users/a/合同", "客户/c.docx");
  const groups = groupSidebarEntries(filterSidebarDocs([first, second, third]));
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "合同 / 客户");
  assert.deepEqual(groups[0].items.map(({ doc }) => doc.id), ["a", "c"]);
  assert.equal(filterSidebarDocs([first], "客户").length, 1);
});

test("browser relative folders are labeled without pretending to be local absolute paths", () => {
  const doc = { name: "a.txt", sourceFile: { relativePath: "uploads/nested/a.txt" } };
  assert.deepEqual(sidebarFolder(doc), { key: "relative:uploads/nested", label: "uploads/nested", path: "", local: false });
  assert.equal(fileAddressHint(doc), "a.txt\nuploads/nested/a.txt");
  assert.equal(sidebarFolder({ name: "old.txt" }).key, "other");
});

test("converted preview names never replace the actual original source address", () => {
  const doc = { name: "legacy.doc", sourceFile: { name: "legacy.docx", localSource: { root_path: "/qa/contracts", directory: "/qa/contracts/nested", relative_path: "nested/legacy.doc" } } };
  assert.equal(fileAddressHint(doc), "legacy.doc\n/qa/contracts/nested/legacy.doc");
});
