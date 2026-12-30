FROM node:24-alpine AS frontend
WORKDIR /build/ui
COPY ui/package*.json ./
RUN npm ci
COPY ui/ ./
RUN npm test && npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /build
COPY pom.xml .
COPY src src
COPY --from=frontend /build/src/main/resources/static/app.js src/main/resources/static/
RUN mvn -B clean package

FROM eclipse-temurin:21-jre
COPY --from=backend /build/target/cricvision-1.0.jar /app.jar
USER 10001
ENTRYPOINT ["java","-jar","/app.jar"]
