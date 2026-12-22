#!/bin/sh
# Builds the Linux packages inside a Debian container, then installs the .deb and smoke-tests it.
# From Windows or macOS, after `npm run build`:
#   docker run --rm -v "<project>:/src:ro" -v "<project>/release:/dist" node:24-bookworm-slim sh /src/scripts/linux-build.sh
set -e
mkdir /work && cd /work
cp -r /src/out /src/resources /src/build /src/scripts /src/package.json /src/package-lock.json /src/electron-builder.yml .
chmod -R u=rwX,go=rX .
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 DEBIAN_FRONTEND=noninteractive
(apt-get update -qq && apt-get install -y -qq --no-install-recommends xvfb xauth fonts-dejavu-core binutils ca-certificates xz-utils >/dev/null) &
npm ci --ignore-scripts --no-audit --no-fund --loglevel=error
wait
npx electron-builder --linux AppImage deb --x64
cp release/*.AppImage release/*.deb /dist/
apt-get install -y -qq --no-install-recommends ./release/*.deb >/dev/null
dpkg -s kundriva | grep -E '^(Package|Version|Status|Depends)'
# Chromium refuses its sandbox for root inside a container, so this check runs as a normal user without it.
useradd -m tester
(cd /opt && /work/release/*.AppImage --appimage-extract >/dev/null && chmod -R a+rX squashfs-root)
chmod -R a+rX /work
smoke() { su tester -c "xvfb-run -a node scripts/smoke-packaged.mjs $1 --no-sandbox --disable-gpu"; }
echo "Checking the installed deb" && smoke /opt/Kundriva/kundriva
echo "Checking the AppImage contents" && smoke /opt/squashfs-root/kundriva
