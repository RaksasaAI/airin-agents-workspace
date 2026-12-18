import { describe, expect, test } from "bun:test";
import { zipSync } from "fflate";
import { unzipWithinLimits, ZipLimitError } from "./zip-limits";

const MB = 1024 * 1024;

/**
 * A ZIP whose one entry inflates to `realBytes` of zeros but declares
 * `declaredBytes` in both its local header and its central directory.
 */
function lyingZip(realBytes: number, declaredBytes: number): Uint8Array {
  const zip = zipSync({ "bomb.bin": new Uint8Array(realBytes) }, { level: 9 });
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  for (let offset = 0; offset + 4 <= zip.length; offset += 1) {
    const signature = view.getUint32(offset, true);

    if (signature === 0x04_03_4b_50) {
      view.setUint32(offset + 22, declaredBytes, true);
    } else if (signature === 0x02_01_4b_50) {
      view.setUint32(offset + 24, declaredBytes, true);
    }
  }

  return zip;
}

describe("unzipWithinLimits", () => {
  test("reads a normal archive like unzipSync", () => {
    const zip = zipSync({
      "a.txt": new TextEncoder().encode("hello"),
      "dir/b.txt": new TextEncoder().encode("world"),
    });

    const files = unzipWithinLimits(zip, {
      maxEntryBytes: 1024,
      maxTotalBytes: 2048,
    });

    expect(Object.keys(files).sort()).toEqual(["a.txt", "dir/b.txt"]);
    expect(new TextDecoder().decode(files["dir/b.txt"])).toBe("world");
  });

  test("stops an entry that inflates past what it declared", () => {
    // About 50 KB on the wire, 64 MB inflated, 1 KB declared.
    const bomb = lyingZip(64 * MB, 1024);

    expect(bomb.length).toBeLessThan(MB);
    expect(() =>
      unzipWithinLimits(bomb, {
        filter: (file) => file.originalSize <= 1024,
        maxEntryBytes: 2 * MB,
        maxTotalBytes: 4 * MB,
      })
    ).toThrow(ZipLimitError);
  });

  test("applies the total limit across entries", () => {
    const zip = zipSync({
      "a.bin": new Uint8Array(3 * MB),
      "b.bin": new Uint8Array(3 * MB),
    });

    expect(() =>
      unzipWithinLimits(zip, { maxEntryBytes: 4 * MB, maxTotalBytes: 5 * MB })
    ).toThrow(ZipLimitError);
  });

  test("skips entries the filter leaves out, without inflating them", () => {
    const zip = zipSync({
      "big.bin": new Uint8Array(8 * MB),
      "keep.txt": new TextEncoder().encode("ok"),
    });

    const files = unzipWithinLimits(zip, {
      filter: (file) => file.name === "keep.txt",
      maxEntryBytes: 16,
      maxTotalBytes: 16,
    });

    expect(Object.keys(files)).toEqual(["keep.txt"]);
  });

  test("rejects data that is not a ZIP, as unzipSync does", () => {
    let thrown: Error | null = null;

    try {
      unzipWithinLimits(new TextEncoder().encode("not a zip"), {
        maxEntryBytes: 1,
        maxTotalBytes: 1,
      });
    } catch (error) {
      thrown = error instanceof Error ? error : null;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown).not.toBeInstanceOf(ZipLimitError);
  });
});
