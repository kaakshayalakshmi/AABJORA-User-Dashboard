#!/usr/bin/env bash
set -eu
umask 077
cd "$(dirname "$0")"
jar="AABJORA.jar"
if [ ! -f "$jar" ]; then
  jar="target/aabjora-1.0.0.jar"
  if [ ! -f "$jar" ]; then
    (cd web && npm ci && npm run build)
    mvn -B -ntp package
  fi
fi
echo "AABJORA will be available at http://localhost:8080/."
echo "Local admin details are in .local/admin.txt if generated automatically."
echo "Keep this terminal open. Press Ctrl+C to stop."
if [ "${OPEN_BROWSER:-yes}" = "yes" ]; then
  (
    for attempt in {1..60}; do
      sleep 1
      if curl -fsS --max-time 2 http://localhost:8080/ 2>/dev/null | grep -q AABJORA; then
        if command -v google-chrome >/dev/null; then google-chrome http://localhost:8080/
        elif command -v open >/dev/null; then open -a "Google Chrome" http://localhost:8080/ || open http://localhost:8080/
        elif command -v xdg-open >/dev/null; then xdg-open http://localhost:8080/
        fi
        break
      fi
    done
  ) &
fi
exec java -jar "$jar"
