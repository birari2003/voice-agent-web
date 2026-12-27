/** Call recordings, kept in this browser's IndexedDB (localStorage is too small for audio). */

export const RECORDING_SAMPLE_RATE = 16000;
const MAX_SAMPLES = RECORDING_SAMPLE_RATE * 60 * 10;
const DB_NAME = "ajs_recordings";
const STORE = "recordings";

export interface CallRecording {
  chunks: Int16Array[];
  samples: number;
}

let current: CallRecording = { chunks: [], samples: 0 };

export const currentRecording = (): CallRecording => current;

/** Starts a new recording. Anyone still holding the previous one can keep using it. */
export function resetRecording(): void {
  current = { chunks: [], samples: 0 };
}

export function recordSamples(chunk: Int16Array): void {
  if (current.samples + chunk.length > MAX_SAMPLES) return;
  current.chunks.push(chunk);
  current.samples += chunk.length;
}

/** Adds the first `seconds` of the assistant's audio, converted to the recording format. */
export function recordPlayback(buffer: AudioBuffer, seconds: number): void {
  const source = buffer.getChannelData(0);
  const step = buffer.sampleRate / RECORDING_SAMPLE_RATE;
  const length = Math.floor(Math.min(source.length, seconds * buffer.sampleRate) / step);
  const out = new Int16Array(Math.max(0, length));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Math.max(-1, Math.min(1, source[Math.floor(i * step)])) * 32767;
  }
  recordSamples(out);
}

function toWav({ chunks, samples }: CallRecording): Blob {
  const header = new DataView(new ArrayBuffer(44));
  const ascii = (offset: number, text: string) =>
    [...text].forEach((char, i) => header.setUint8(offset + i, char.charCodeAt(0)));
  const bytes = samples * 2;
  ascii(0, "RIFF");
  header.setUint32(4, 36 + bytes, true);
  ascii(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // mono
  header.setUint32(24, RECORDING_SAMPLE_RATE, true);
  header.setUint32(28, RECORDING_SAMPLE_RATE * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  ascii(36, "data");
  header.setUint32(40, bytes, true);
  return new Blob([header.buffer, ...(chunks as unknown as BlobPart[])], { type: "audio/wav" });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveRecording(complaintId: string, recording: CallRecording): Promise<void> {
  if (recording.samples) await run("readwrite", (s) => s.put(toWav(recording), complaintId));
}

export const loadRecording = (complaintId: string): Promise<Blob | undefined> =>
  run("readonly", (s) => s.get(complaintId) as IDBRequest<Blob | undefined>);

export const deleteRecording = (complaintId: string): Promise<undefined> =>
  run("readwrite", (s) => s.delete(complaintId));
