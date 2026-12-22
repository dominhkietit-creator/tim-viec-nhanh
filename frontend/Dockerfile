# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false
COPY package.json package-lock.json ./
RUN --mount=type=cache,id=tvn-npm,target=/root/.npm npm ci --include=dev

FROM deps AS build
ARG SITE_URL=http://localhost:3000
ARG AUTH_USER_SERVICE_URL=http://auth-user-service:8081
ARG CV_SERVICE_URL=http://cv-service:8082
ARG JOB_SERVICE_URL=http://job-recruitment-service:8083
ARG AI_SERVICE_URL=http://ai-service:8084
ARG SUBSCRIPTION_SERVICE_URL=http://subscription-service:8085
ENV DOCKER_BUILD=1 \
    SITE_URL=${SITE_URL} \
    AUTH_USER_SERVICE_URL=${AUTH_USER_SERVICE_URL} \
    CV_SERVICE_URL=${CV_SERVICE_URL} \
    JOB_SERVICE_URL=${JOB_SERVICE_URL} \
    AI_SERVICE_URL=${AI_SERVICE_URL} \
    SUBSCRIPTION_SERVICE_URL=${SUBSCRIPTION_SERVICE_URL}
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS voice-runtime
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/piper \
    && /opt/piper/bin/pip install --no-cache-dir piper-tts==1.9.2
ARG PIPER_VOICE_URL=https://huggingface.co/rhasspy/piper-voices/resolve/e929968c3761f1c281875787685a745863db838d/vi/vi_VN/vais1000/medium
ADD --chmod=644 --checksum=sha256:0567643f67b8329a46b3f0b549befc58e1e7e21ef558677768068d23a41d8471 ${PIPER_VOICE_URL}/vi_VN-vais1000-medium.onnx /opt/voice/vi_VN-vais1000-medium.onnx
ADD --chmod=644 ${PIPER_VOICE_URL}/vi_VN-vais1000-medium.onnx.json /opt/voice/vi_VN-vais1000-medium.onnx.json
ADD --chmod=644 ${PIPER_VOICE_URL}/MODEL_CARD /opt/voice/MODEL_CARD
RUN chmod 755 /opt/voice

FROM voice-runtime AS interview-runtime
RUN /opt/piper/bin/pip install --no-cache-dir faster-whisper==1.2.1
ARG WHISPER_MODEL_URL=https://huggingface.co/trenchstravy/faster-whisper-small-int8/resolve/172b3af35dbb7f160ebdf63c0287b73b8e7525e1
ADD --chmod=644 --checksum=sha256:174c2c9621b6956913f41dd2a0df13ddcf4596d4fcb853450bea588ee4a9cda0 ${WHISPER_MODEL_URL}/model.bin /opt/whisper/model.bin
ADD --chmod=644 ${WHISPER_MODEL_URL}/config.json /opt/whisper/config.json
ADD --chmod=644 ${WHISPER_MODEL_URL}/tokenizer.json /opt/whisper/tokenizer.json
ADD --chmod=644 ${WHISPER_MODEL_URL}/vocabulary.json /opt/whisper/vocabulary.json
ADD --chmod=644 ${WHISPER_MODEL_URL}/preprocessor_config.json /opt/whisper/preprocessor_config.json
RUN chmod 755 /opt/whisper
COPY server/transcribe-interview.py /opt/whisper/transcribe-interview.py

FROM interview-runtime AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
RUN mkdir -p .next/cache && chown -R node:node .next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=10 \
    CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
