const silenceMs = 2500;
const maxRecordingMs = 90000;

export function recordInterviewAnswer(stream, context, { automatic, onStop, onError }) {
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  const samples = new Float32Array(analyser.fftSize);
  const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
    .find((type) => MediaRecorder.isTypeSupported(type));
  let recorder;
  let timer;
  let stopped = false;
  let voicedMs = 0;
  const chunks = [];

  function cleanup() {
    clearInterval(timer);
    source.disconnect();
    for (const track of stream.getAudioTracks()) track.enabled = false;
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    if (recorder.state !== "inactive") recorder.stop();
  }

  try {
    recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      cleanup();
      onStop(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type }), voicedMs >= 150);
    };
    recorder.onerror = () => {
      cleanup();
      onError();
    };
    source.connect(analyser);
    for (const track of stream.getAudioTracks()) track.enabled = true;
    recorder.start();
  } catch (error) {
    cleanup();
    throw error;
  }

  const startedAt = performance.now();
  let lastVoiceAt = startedAt;
  timer = setInterval(() => {
    const now = performance.now();
    if (automatic) {
      analyser.getFloatTimeDomainData(samples);
      const energy = samples.reduce((sum, sample) => sum + sample * sample, 0);
      if (Math.sqrt(energy / samples.length) > 0.012) {
        voicedMs += 50;
        lastVoiceAt = now;
      }
    }
    if (now - startedAt >= maxRecordingMs || (voicedMs >= 150 && now - lastVoiceAt >= silenceMs)) stop();
  }, 50);

  return {
    stop,
    abort() {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      stop();
      cleanup();
    },
  };
}
