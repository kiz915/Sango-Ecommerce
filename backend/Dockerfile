FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN sed -i 's/\r$//' ./mvnw && chmod +x ./mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/target/*.jar app.jar
USER app
EXPOSE 8080
# Without a database address the app would run on throwaway demo data, so it must not start
CMD ["sh", "-c", ": ${SPRING_DATASOURCE_URL:?is not set} && exec java -XX:MaxRAMPercentage=75 $JAVA_OPTS -jar app.jar"]
