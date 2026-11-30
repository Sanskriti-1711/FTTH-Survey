import type { AiElementType } from '../utils/element-type';

// ── Tape Studio (the tape test rig) ───────────────────────────────────────
//
// Every capture that leaves this screen is also posted to the local Tape
// Studio app (tools/tape_studio.py), which reads the tape and returns one
// uploadable image with the reading, GPS and span ids burned into a
// NoteCam-style plate. The field path below is unchanged: this is a side
// channel for testing the reader, not part of the inspection flow.
//
// Off unless the app was built with EXPO_PUBLIC_TAPE_STUDIO_URL set, so a
// production build never depends on a laptop being awake.
//
//   EXPO_PUBLIC_TAPE_STUDIO_URL=http://192.168.1.20:8765 npx expo start
//
// A failed post is swallowed: the phone must keep working when the rig is off.

const BASE = (process.env.EXPO_PUBLIC_TAPE_STUDIO_URL ?? '').trim().replace(/\/+$/, '');

export const tapeStudioEnabled = BASE.length > 0;

export interface TapeStudioFrameMeta {
  elementType?: AiElementType;
  spanId?: string;
  spanNote?: string;
  spanFrom?: string;
  spanTo?: string;
  latitude?: number;
  longitude?: number;
  accuracyM?: number;
  capturedAt?: string;
  mode?: 'fast' | 'accurate';
}

/** `DD-MM-YYYY HH:MM`, the way the NoteCam plate prints a capture time. */
function stamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/**
 * POST a caught frame to `/api/frame`. Returns true when the rig accepted it
 * (a read is queued), false when the rig is off or unreachable.
 *
 * The frame travels as a data URL: the rig takes JSON or a raw image body, and
 * base64 is what the file system hands us without a multipart encoder.
 */
export async function sendFrameToTapeStudio(
  photo: { uri: string; mimeType?: string | null },
  meta: TapeStudioFrameMeta = {}
): Promise<boolean> {
  if (!BASE) return false;
  try {
    const FileSystem = await import('expo-file-system/legacy');
    const base64 = await FileSystem.readAsStringAsync(photo.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const body: Record<string, unknown> = {
      image: `data:${photo.mimeType ?? 'image/jpeg'};base64,${base64}`,
      source: 'capture-app',
      mode: meta.mode ?? 'accurate',
      captured_at: meta.capturedAt ?? stamp(new Date()),
    };
    if (meta.elementType) body.element_type = meta.elementType;
    if (meta.spanId) body.span_id = meta.spanId;
    if (meta.spanNote) body.span_note = meta.spanNote;
    if (meta.spanFrom) body.span_from = meta.spanFrom;
    if (meta.spanTo) body.span_to = meta.spanTo;
    if (meta.latitude != null) body.latitude = meta.latitude;
    if (meta.longitude != null) body.longitude = meta.longitude;
    if (meta.accuracyM != null) body.accuracy_m = meta.accuracyM;

    const response = await fetch(`${BASE}/api/frame`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}
