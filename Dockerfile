FROM node:24-bookworm-slim AS frontend
WORKDIR /ui
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /project
COPY pom.xml .
COPY src/ src/
COPY --from=frontend /ui/dist/ web/dist/
RUN mvn -B -ntp package

FROM eclipse-temurin:21-jre
WORKDIR /portal
RUN useradd -u 10001 -m portal && mkdir .local && chown portal .local
COPY --from=build /project/target/aabjora-1.0.0.jar app.jar
USER portal
ENTRYPOINT ["java","-jar","app.jar"]
