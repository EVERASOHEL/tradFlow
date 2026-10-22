@echo off
title TradFlow Backend - Spring Boot
cd /d "%~dp0"

set "JAVA_HOME=C:\Program Files\Java\jdk-25.0.4"
set "PATH=C:\Program Files\Java\jdk-25.0.4\bin;%PATH%"

echo ===================================================
echo   TradFlow Backend - Starting with Java 25
echo ===================================================
java -version
echo.

call mvn spring-boot:run
pause
