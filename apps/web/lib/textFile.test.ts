import { describe, expect, it } from "vitest";
import { decodeTextFile } from "./textFile";

describe("decodeTextFile", () => {
  it("reads UTF-8, dropping a byte-order mark", () => {
    expect(decodeTextFile(new TextEncoder().encode("Prénom;Nom\nLéa;Müller"))).toBe("Prénom;Nom\nLéa;Müller");
    expect(decodeTextFile(new TextEncoder().encode("\uFEFFLéa"))).toBe("Léa");
  });

  it("reads a Windows-1252 export from French Excel with its accents", () => {
    const bytes = Uint8Array.from([0x50, 0x72, 0xe9, 0x6e, 0x6f, 0x6d, 0x3b, 0x47, 0x61, 0xeb, 0x6c, 0x20, 0x80]); // "Prénom;Gaël €"
    expect(decodeTextFile(bytes)).toBe("Prénom;Gaël €");
  });

  it("reads plain ASCII the same either way", () => {
    expect(decodeTextFile(new TextEncoder().encode("Lea,Martin"))).toBe("Lea,Martin");
  });
});
