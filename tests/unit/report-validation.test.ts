import { describe, expect, it } from "vitest";
import { createReportSchema } from "../../src/lib/validations/report";
import { validateInitialImages } from "../../src/lib/media";

const validReport = {
  title: "Unsafe pothole near school entrance",
  description: "A large pothole near the school entrance is hazardous for pedestrians and vehicles.",
  categoryId: "11111111-1111-4111-8111-111111111111",
  wardId: "22222222-2222-4222-8222-222222222222",
  latitude: 23.8103,
  longitude: 90.4125,
  address: "School Road, Ward 12",
};

describe("createReportSchema", () => {
  it("accepts a complete report and applies NORMAL priority by default", () => {
    const result = createReportSchema.parse(validReport);
    expect(result).toMatchObject({ ...validReport, severity: "NORMAL" });
  });

  describe("incident photograph validation", () => {
    it("requires at least one photograph", () => {
      expect(() => validateInitialImages([])).toThrow(/at least one/i);
    });

    it("rejects unsupported types and oversized files", () => {
      const textFile = new File(["text"], "notes.txt", { type: "text/plain" });
      expect(() => validateInitialImages([textFile])).toThrow(/JPEG, PNG, or WebP/i);

      const largeFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.jpg", { type: "image/jpeg" });
      expect(() => validateInitialImages([largeFile])).toThrow(/5 MB/i);
    });

    it("accepts JPEG, PNG and WebP photographs", () => {
      const files = [
        new File(["jpeg"], "incident.jpg", { type: "image/jpeg" }),
        new File(["png"], "incident.png", { type: "image/png" }),
        new File(["webp"], "incident.webp", { type: "image/webp" }),
      ];
      expect(() => validateInitialImages(files)).not.toThrow();
    });
  });

  it("rejects coordinates outside the valid geographic range", () => {
    const result = createReportSchema.safeParse({ ...validReport, latitude: 91, longitude: -181 });
    expect(result.success).toBe(false);
  });

  it("rejects short descriptions and malformed identifiers", () => {
    const result = createReportSchema.safeParse({ ...validReport, description: "Too short", categoryId: "not-a-uuid" });
    expect(result.success).toBe(false);
  });
});
