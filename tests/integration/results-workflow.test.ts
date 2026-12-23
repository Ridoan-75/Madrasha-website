import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/server/auth/guard";
import { db } from "@/server/db";
import { ensureTestUser, examClassFixture, fakeUser } from "../support/fixtures";

const session: { user: AuthUser | null } = { user: null };
vi.mock("@/server/auth/guard", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@/server/auth/guard")>();
  return {
    ...mod,
    authorize: async (permission?: Parameters<typeof mod.authorize>[0]) => {
      if (!session.user) throw new mod.AuthorizationError("unauthenticated");
      if (permission && !mod.can(session.user, permission)) throw new mod.AuthorizationError("forbidden");
      return session.user;
    },
  };
});

const { changePublication, commitResultImport, createResultImport, flagImportRow, saveResultEntry } = await import("@/server/actions/admin/results-actions");

async function storeTestFile(name: string, kind: "CSV" | "PDF", body: Buffer) {
  const key = `private/test/${crypto.randomUUID()}-${name}`;
  const full = path.resolve(process.env.LOCAL_STORAGE_DIR!, key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, body);
  return db.mediaAsset.create({ data: { provider: "LOCAL", storageKey: key, visibility: "PRIVATE", kind, mimeType: kind === "CSV" ? "text/csv" : "application/pdf", sizeBytes: body.length, originalName: name, checksum: crypto.createHash("sha256").update(body).digest("hex") } });
}

function textPdf(lines: string[]) {
  const stream = lines.map((l, i) => `BT /F1 11 Tf 40 ${780 - i * 18} Td (${l}) Tj ET`).join("\n");
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n";
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out);
}

const marks = (ids: string[], values: (number | "AB")[]) => Object.fromEntries(ids.map((id, i) => [id, values[i] === "AB" ? { obtained: null, isAbsent: true } : { obtained: values[i] as number, isAbsent: false }]));

describe("manual entry, revisions and publication", () => {
  let f: Awaited<ReturnType<typeof examClassFixture>>;
  beforeAll(async () => {
    await ensureTestUser();
    f = await examClassFixture();
  });
  beforeEach(() => {
    session.user = fakeUser();
  });

  it("rejects unauthenticated and unauthorised staff on the server", async () => {
    session.user = null;
    const anon = await saveResultEntry({ examinationClassId: f.ec.id, roll: "1", registrationNo: "111111", studentNameBn: "", studentNameEn: "A", fatherName: "", motherName: "", sectionName: "", remarks: "", marks: {}, reason: "" });
    expect(anon).toMatchObject({ ok: false, code: "unauthenticated" });
    session.user = fakeUser(["notices.manage"]);
    const editor = await saveResultEntry({ examinationClassId: f.ec.id, roll: "1", registrationNo: "111111", studentNameBn: "", studentNameEn: "A", fatherName: "", motherName: "", sectionName: "", remarks: "", marks: {}, reason: "" });
    expect(editor).toMatchObject({ ok: false, code: "forbidden" });
  });

  it("computes and stores a result, then records revisions with reasons once published", async () => {
    const ids = f.subjects.map((s) => s.id);
    const created = await saveResultEntry({ examinationClassId: f.ec.id, roll: "1", registrationNo: "111111", studentNameBn: "", studentNameEn: "Abdullah", fatherName: "", motherName: "", sectionName: "A", remarks: "", marks: marks(ids, [85, 72, 55]), reason: "" });
    expect(created.ok).toBe(true);
    const r = await db.studentResult.findFirstOrThrow({ where: { examinationClassId: f.ec.id, registrationNo: "111111" } });
    expect(r.gpa?.toNumber()).toBe(4); // (5 + 4 + 3) / 3
    expect(r.outcome).toBe("PASS");

    await db.examinationClass.update({ where: { id: f.ec.id }, data: { publicationStatus: "PUBLISHED" } });
    const noReason = await saveResultEntry({ examinationClassId: f.ec.id, resultId: r.id, roll: "1", registrationNo: "111111", studentNameBn: "", studentNameEn: "Abdullah", fatherName: "", motherName: "", sectionName: "A", remarks: "", marks: marks(ids, [85, 72, 20]), reason: "" });
    expect(noReason.ok).toBe(false);
    const withReason = await saveResultEntry({ examinationClassId: f.ec.id, resultId: r.id, roll: "1", registrationNo: "111111", studentNameBn: "", studentNameEn: "Abdullah", fatherName: "", motherName: "", sectionName: "A", remarks: "", marks: marks(ids, [85, 72, 20]), reason: "Mathematics marks were mis-typed" });
    expect(withReason.ok).toBe(true);
    const after = await db.studentResult.findUniqueOrThrow({ where: { id: r.id }, include: { revisions: true } });
    expect(after.outcome).toBe("FAIL");
    expect(after.version).toBe(2);
    expect(after.revisions).toHaveLength(1);
    expect(after.revisions[0]).toMatchObject({ reason: "Mathematics marks were mis-typed", wasPublished: true });
    await db.examinationClass.update({ where: { id: f.ec.id }, data: { publicationStatus: "DRAFT" } });
  });

  it("only staff with publication rights can publish, and only with a verified scheme", async () => {
    session.user = fakeUser(["results.manage"]);
    expect(await changePublication({ examinationClassId: f.ec.id, action: "publish", reason: "" })).toMatchObject({ ok: false });
    expect((await changePublication({ examinationClassId: f.ec.id, action: "review", reason: "" })).ok).toBe(true);

    session.user = fakeUser(["results.manage", "results.publish"]);
    await db.gradingScheme.update({ where: { id: f.scheme.id }, data: { isVerified: false } });
    const blocked = await changePublication({ examinationClassId: f.ec.id, action: "publish", reason: "" });
    expect(blocked).toMatchObject({ ok: false });
    expect(blocked.ok ? "" : blocked.error).toMatch(/not been verified/);
    await db.gradingScheme.update({ where: { id: f.scheme.id }, data: { isVerified: true } });
    expect((await changePublication({ examinationClassId: f.ec.id, action: "publish", reason: "" })).ok).toBe(true);
    expect((await db.examinationClass.findUniqueOrThrow({ where: { id: f.ec.id } })).publicationStatus).toBe("PUBLISHED");
    expect(await changePublication({ examinationClassId: f.ec.id, action: "unpublish", reason: "" })).toMatchObject({ ok: false }); // reason required
    expect((await changePublication({ examinationClassId: f.ec.id, action: "unpublish", reason: "Correction pending" })).ok).toBe(true);
    const log = await db.auditLog.findFirst({ where: { entityId: f.ec.id, action: "result.publication.publish" } });
    expect(log).not.toBeNull();
  });
});

describe("CSV import staging and commit", () => {
  let f: Awaited<ReturnType<typeof examClassFixture>>;
  beforeAll(async () => {
    await ensureTestUser();
    session.user = fakeUser();
    f = await examClassFixture();
    // An existing result that the import will duplicate.
    await saveResultEntry({ examinationClassId: f.ec.id, roll: "3", registrationNo: "333333", studentNameBn: "", studentNameEn: "Existing", fatherName: "", motherName: "", sectionName: "", remarks: "", marks: marks(f.subjects.map((s) => s.id), [50, 50, 50]), reason: "" });
  });

  it("stages rows with statuses, saves nothing until commit, and never publishes", async () => {
    session.user = fakeUser();
    const csv = ["roll,registration,name,QUR,BAN,MATH", "1,111111,Valid Student,80,70,60", "2,222222,Bad Marks,80,170,60", "3,333333,Duplicate,90,90,90", "4,111111,Same reg twice,50,50,50"].join("\n");
    const file = await storeTestFile("results.csv", "CSV", Buffer.from(csv));
    const before = await db.studentResult.count({ where: { examinationClassId: f.ec.id } });
    const created = await createResultImport({ examinationClassId: f.ec.id, fileId: file.id });
    expect(created.ok).toBe(true);
    const imp = await db.resultImport.findUniqueOrThrow({ where: { id: created.ok ? created.data.id : "" }, include: { rows: { orderBy: { rowNumber: "asc" } } } });
    expect(imp.rows.map((r) => r.status)).toEqual(["ERROR", "ERROR", "DUPLICATE", "ERROR"]); // reg 111111 twice; marks out of range
    expect(await db.studentResult.count({ where: { examinationClassId: f.ec.id } })).toBe(before);

    // Skip the duplicate-reg row, fix nothing else: only valid rows may be saved.
    await flagImportRow({ rowId: imp.rows[3].id, skip: true });
    const reval = await db.resultImport.findUniqueOrThrow({ where: { id: imp.id }, include: { rows: { orderBy: { rowNumber: "asc" } } } });
    expect(reval.rows[0].status).toBe("VALID");

    expect(await commitResultImport({ importId: imp.id, confirm: false as unknown as true })).toMatchObject({ ok: false });
    const committed = await commitResultImport({ importId: imp.id, confirm: true });
    expect(committed).toMatchObject({ ok: true, data: { saved: 1 } });
    expect(await db.studentResult.count({ where: { examinationClassId: f.ec.id } })).toBe(before + 1);
    const existing = await db.studentResult.findFirstOrThrow({ where: { examinationClassId: f.ec.id, registrationNo: "333333" } });
    expect(existing.studentNameEn).toBe("Existing"); // duplicate not overwritten without consent
    expect((await db.examinationClass.findUniqueOrThrow({ where: { id: f.ec.id } })).publicationStatus).toBe("DRAFT");
  });

  it("flags every PDF-extracted row for review and never auto-saves it", async () => {
    session.user = fakeUser();
    const pdf = textPdf(["Roll Registration Name QUR BAN MATH", "11 | 20261111 | Karim Uddin | 81 | 72 | 64", "12 | 20261112 | Rahim Ali | 55 | AB | 48"]);
    const file = await storeTestFile("sheet.pdf", "PDF", pdf);
    const created = await createResultImport({ examinationClassId: f.ec.id, fileId: file.id });
    expect(created.ok).toBe(true);
    const imp = await db.resultImport.findUniqueOrThrow({ where: { id: created.ok ? created.data.id : "" }, include: { rows: true } });
    expect(imp.source).toBe("PDF_TEXT");
    expect(imp.rows.length).toBe(2);
    expect(imp.rows.every((r) => r.status !== "VALID")).toBe(true);
    expect(await db.studentResult.count({ where: { importId: imp.id } })).toBe(0);
  });
});
