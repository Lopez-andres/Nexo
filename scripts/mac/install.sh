#!/bin/zsh
# Crea Nexo.app en /Applications y su atajo en el Escritorio (LOCAL-APP-001).
set -eu
REPO=${0:A:h:h:h}
APP=/Applications/Nexo.app
ID=app.nexo.local

if [[ -e $APP && $(plutil -extract CFBundleIdentifier raw "$APP/Contents/Info.plist" 2>/dev/null) != $ID ]]; then
  print -u2 "Ya existe otra aplicación en $APP; no la toco."; exit 1
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -swift-version 5 -O "$REPO/scripts/mac/Nexo.swift" -o "$APP/Contents/MacOS/Nexo"
swift "$REPO/scripts/mac/icon.swift" "$REPO/src/app/icon.svg" "$tmp/Nexo.iconset"
iconutil -c icns "$tmp/Nexo.iconset" -o "$APP/Contents/Resources/Nexo.icns"

plist="$APP/Contents/Info.plist"
cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>$ID</string>
  <key>CFBundleName</key><string>Nexo</string>
  <key>CFBundleExecutable</key><string>Nexo</string>
  <key>CFBundleIconFile</key><string>Nexo</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSDesktopFolderUsageDescription</key><string>Nexo está guardado en una carpeta del Escritorio y la necesita para arrancar.</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
plutil -insert NexoRepo -string "$REPO" "$plist"
codesign --force --sign - "$APP"
touch "$APP"

[[ -e "$HOME/Desktop/Nexo" || -L "$HOME/Desktop/Nexo" ]] || ln -s "$APP" "$HOME/Desktop/Nexo"
print "Listo: $APP"
