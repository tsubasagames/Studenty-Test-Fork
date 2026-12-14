#!/bin/bash
export ELECTRON_OZONE_PLATFORM_HINT="${ELECTRON_OZONE_PLATFORM_HINT:-auto}"
exec zypak-wrapper /app/main/studenty/node_modules/.bin/electron /app/main/studenty --ozone-platform-hint=auto --enable-features=WebRTCPipeWireCapturer,WaylandWindowDecorations "$@"
