import {
  Unzip,
  type UnzipFileInfo,
  UnzipInflate,
  type Unzipped,
  unzipSync,
} from "fflate";

/** Thrown when an archive inflates past the limits it was opened with. */
export class ZipLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZipLimitError";
  }
}

export interface ZipLimits {
  /** Runs on each central-directory entry; false leaves the entry out. */
  filter?: (file: UnzipFileInfo) => boolean;
  /** Most bytes one entry may inflate to. */
  maxEntryBytes: number;
  /** Most bytes all kept entries may inflate to together. */
  maxTotalBytes: number;
}

/**
 * Like fflate's `unzipSync`, but the limits hold for the bytes the archive
 * really produces. `unzipSync` sizes each output from the size the archive
 * declares, so a small ZIP that declares tiny entries can still inflate to
 * gigabytes (a zip bomb).
 *
 * The central directory is read first (it also rejects data that is not a
 * ZIP) and `filter` sees each entry there. The kept entries are then inflated
 * as a stream and counted as they come out; the run stops at the first byte
 * over a limit.
 */
export function unzipWithinLimits(
  data: Uint8Array,
  limits: ZipLimits
): Unzipped {
  const selected = new Set<string>();

  unzipSync(data, {
    filter: (file) => {
      if (!limits.filter || limits.filter(file)) {
        selected.add(file.name);
      }

      // Nothing is inflated here; the stream below does that, counted.
      return false;
    },
  });

  const output: Unzipped = {};
  let total = 0;
  let failure: Error | null = null;

  const unzip = new Unzip((file) => {
    if (failure !== null || !selected.has(file.name)) {
      return;
    }

    if (Object.hasOwn(output, file.name)) {
      failure = new Error("invalid zip data");

      return;
    }

    const chunks: Uint8Array[] = [];
    let size = 0;

    file.ondata = (error, chunk, final) => {
      if (failure !== null) {
        return;
      }

      if (error) {
        failure = error;

        return;
      }

      size += chunk.length;
      total += chunk.length;

      if (size > limits.maxEntryBytes || total > limits.maxTotalBytes) {
        failure = new ZipLimitError("ZIP file inflates past its size limit.");
        file.terminate();

        return;
      }

      chunks.push(chunk);

      if (final) {
        output[file.name] = concat(chunks, size);
      }
    };

    file.start();
  });

  unzip.register(UnzipInflate);
  unzip.push(data, true);

  if (failure !== null) {
    throw failure;
  }

  // Local headers that disagree with the central directory are not a ZIP
  // we read.
  for (const name of selected) {
    if (!Object.hasOwn(output, name)) {
      throw new Error("invalid zip data");
    }
  }

  return output;
}

function concat(chunks: Uint8Array[], size: number): Uint8Array {
  if (chunks.length === 1 && chunks[0]) {
    return chunks[0];
  }

  const joined = new Uint8Array(size);
  let offset = 0;

  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }

  return joined;
}
