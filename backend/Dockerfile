# syntax=docker/dockerfile:1
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /workspace
ARG SERVICE
COPY pom.xml pom.xml
COPY image-storage/pom.xml image-storage/pom.xml
COPY auth-user-service/pom.xml auth-user-service/pom.xml
COPY cv-service/pom.xml cv-service/pom.xml
COPY ai-service/pom.xml ai-service/pom.xml
COPY job-recruitment-service/pom.xml job-recruitment-service/pom.xml
COPY subscription-service/pom.xml subscription-service/pom.xml
COPY image-storage/src/main image-storage/src/main
COPY ${SERVICE}/src/main ${SERVICE}/src/main
RUN case "$SERVICE" in \
      auth-user-service|cv-service|ai-service|job-recruitment-service|subscription-service) ;; \
      *) echo 'Unsupported SERVICE build argument' >&2; exit 1 ;; \
    esac
RUN --mount=type=cache,id=tvn-maven,target=/root/.m2,sharing=locked \
    mvn -B -ntp -Dmaven.test.skip=true -pl "$SERVICE" -am package

FROM eclipse-temurin:17-jre-jammy AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 app \
    && useradd --uid 10001 --gid app --no-create-home app \
    && mkdir -p /var/lib/tvn/assets \
    && chown app:app /var/lib/tvn/assets
WORKDIR /app
ARG SERVICE
RUN case "$SERVICE" in \
      auth-user-service|cv-service|ai-service|job-recruitment-service|subscription-service) ;; \
      *) echo 'Unsupported SERVICE build argument' >&2; exit 1 ;; \
    esac
COPY --from=build --chown=app:app /workspace/${SERVICE}/target/*.jar /app/app.jar
USER app
ENV SERVER_PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=65.0 -Dfile.encoding=UTF-8 -Duser.timezone=UTC" \
    CV_PDF_FONT_PATH=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=10 \
    CMD curl --fail --silent "http://127.0.0.1:${SERVER_PORT}/actuator/health" > /dev/null || exit 1
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
