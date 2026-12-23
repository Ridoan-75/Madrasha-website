import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { lookupPublishedResult } from "@/server/results/lookup";
import { searchResultAction } from "@/server/actions/public-actions";
import { addResult, examClassFixture } from "../support/fixtures";

describe("public result lookup", () => {
  let f: Awaited<ReturnType<typeof examClassFixture>>;
  beforeAll(async () => {
    f = await examClassFixture({ published: true });
    await addResult(f.ec.id, f.subjects, "1", "20269001");
    await addResult(f.ec.id, f.subjects, "2", "20269002");
    await addResult(f.otherEc.id, f.subjects, "1", "20269001");
  });
  const q = (over: Partial<{ yearId: string; examId: string; classId: string; roll: string; registration: string }> = {}) => ({ yearId: f.year.id, examId: f.exam.id, classId: f.klass.id, roll: "1", registration: "20269001", ...over });

  it("returns exactly the matching student's result", async () => {
    const r = await lookupPublishedResult(q());
    expect(r?.student.roll).toBe("1");
    expect(r?.student.registrationNo).toBe("20269001");
    expect(r?.subjects).toHaveLength(3);
  });

  it("accepts Bengali digits and spaces in the input", async () => {
    expect(await lookupPublishedResult(q({ roll: " ১ ", registration: "২০২৬ ৯০০১" }))).not.toBeNull();
  });

  it("never returns another student's result for a mismatched combination", async () => {
    expect(await lookupPublishedResult(q({ registration: "20269002" }))).toBeNull(); // roll 1 + reg of roll 2
    expect(await lookupPublishedResult(q({ roll: "2" }))).toBeNull(); // roll 2 + reg of roll 1
    expect(await lookupPublishedResult(q({ roll: "9", registration: "99999999" }))).toBeNull();
  });

  it("is scoped to the selected year and class", async () => {
    const other = await lookupPublishedResult(q({ classId: f.other.id }));
    expect(other?.exam.classNameEn).toBe(f.other.nameEn); // same roll/reg in another class resolves only there
    expect(await lookupPublishedResult(q({ yearId: "00000000-0000-0000-0000-000000000000" }))).toBeNull();
  });

  it("hides unpublished and withheld results", async () => {
    await db.examinationClass.update({ where: { id: f.ec.id }, data: { publicationStatus: "WITHHELD" } });
    expect(await lookupPublishedResult(q())).toBeNull();
    await db.examinationClass.update({ where: { id: f.ec.id }, data: { publicationStatus: "DRAFT" } });
    expect(await lookupPublishedResult(q())).toBeNull();
    await db.examinationClass.update({ where: { id: f.ec.id }, data: { publicationStatus: "PUBLISHED" } });
  });

  it("hides results of a deleted examination", async () => {
    await db.examination.update({ where: { id: f.exam.id }, data: { deletedAt: new Date() } });
    expect(await lookupPublishedResult(q())).toBeNull();
    await db.examination.update({ where: { id: f.exam.id }, data: { deletedAt: null } });
  });
});

describe("result search action", () => {
  let f: Awaited<ReturnType<typeof examClassFixture>>;
  beforeAll(async () => {
    await db.rateLimit.deleteMany();
    f = await examClassFixture({ published: true });
    await addResult(f.ec.id, f.subjects, "5", "20265555");
  });
  const form = (roll: string, registration: string) => {
    const fd = new FormData();
    Object.entries({ yearId: f.year.id, examId: f.exam.id, classId: f.klass.id, roll, registration }).forEach(([k, v]) => fd.set(k, v));
    return fd;
  };

  it("returns the marksheet for a correct search", async () => {
    const r = await searchResultAction({ status: "idle" }, form("5", "20265555"));
    expect(r.status).toBe("found");
  });

  it("returns the same generic error for any mismatch", async () => {
    const a = await searchResultAction({ status: "idle" }, form("5", "20260000"));
    const b = await searchResultAction({ status: "idle" }, form("6", "20265555"));
    expect(a).toEqual({ status: "error", code: "not_found" });
    expect(b).toEqual(a);
  });

  it("rejects malformed input without querying", async () => {
    expect(await searchResultAction({ status: "idle" }, form("5; DROP TABLE", "x"))).toEqual({ status: "error", code: "invalid" });
  });

  it("rate-limits guessing registration numbers for one roll", async () => {
    let last;
    for (let i = 0; i < 14; i++) last = await searchResultAction({ status: "idle" }, form("77", `2026${String(i).padStart(4, "0")}`));
    expect(last).toEqual({ status: "error", code: "rate_limited" });
  });

  it("respects the result-search switch", async () => {
    await db.institutionSettings.update({ where: { id: "default" }, data: { resultSearchEnabled: false } });
    expect(await searchResultAction({ status: "idle" }, form("5", "20265555"))).toEqual({ status: "error", code: "disabled" });
    await db.institutionSettings.update({ where: { id: "default" }, data: { resultSearchEnabled: true } });
  });
});
