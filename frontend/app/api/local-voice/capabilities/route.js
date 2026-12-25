import { requireCandidateSession } from "@/lib/server-auth";
import {
  LOCAL_VOICE_LIMITS,
  checkLocalVoiceRuntimeReadiness,
  isLocalVoiceEnabled,
} from "@/lib/local-voice-server";

export async function GET(request) {
  const auth = await requireCandidateSession(request);
  if (!auth.ok) {
    return new Response(null, { status: auth.status });
  }

  const enabled = isLocalVoiceEnabled();
  const runtime = checkLocalVoiceRuntimeReadiness();

  return Response.json(
    {
      enabled,
      sttReady: runtime.sttReady,
      ttsReady: runtime.ttsReady,
      ready: enabled && runtime.ready,
      mode: "TURN_BASED",
      limits: {
        sttMaxBytes: LOCAL_VOICE_LIMITS.sttMaxBytes,
        sttMaxDurationSec: LOCAL_VOICE_LIMITS.sttMaxDurationSec,
        ttsMaxChars: LOCAL_VOICE_LIMITS.ttsMaxChars,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
