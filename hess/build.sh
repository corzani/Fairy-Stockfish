#!/bin/sh
# Fairy-Stockfish for Hess, from this commit: the engine for Linux (static) and Windows, and ffish.js (the rules
# Hess uses in the page), so engine and rules are the same code. Then the xiangqi and janggi nets, checked.
#   hess/build.sh          → hess/out/
# Needs Podman. The builds run without network; only the nets are downloaded (and checked against their SHA-256).
set -e
cd "$(dirname "$0")/.."
out=hess/out
rm -rf "$out"; mkdir -p "$out"

image=localhost/fsf-hess:$(sha256sum hess/Containerfile | cut -c1-12)
podman image exists "$image" || podman build -q -t "$image" -f hess/Containerfile hess >/dev/null
emsdk=docker.io/emscripten/emsdk:1.39.16@sha256:38c8ee5d6f800b4515f2821ab3430f8bbc76a4183d7475306e5dbf8d57abb5c0
run() { img=$1; shift; podman run --rm --network none --security-opt label=disable -v "$PWD":/w -w /w/src "$img" sh -ec "$*"; }

for arch in x86-64-bmi2 x86-64-modern x86-64; do
  run "$image" "make clean >/dev/null; make -j\$(nproc) build COMP=gcc ARCH=$arch largeboards=yes EXTRALDFLAGS=-static EXE=../$out/fairy-stockfish-largeboard_$arch >/dev/null; strip ../$out/fairy-stockfish-largeboard_$arch"
  run "$image" "make clean >/dev/null; make -j\$(nproc) build COMP=mingw ARCH=$arch largeboards=yes EXE=../$out/fairy-stockfish-largeboard_$arch.exe >/dev/null; x86_64-w64-mingw32-strip ../$out/fairy-stockfish-largeboard_$arch.exe"
done
run "$image" "make clean >/dev/null"
run "$emsdk" "make -f Makefile_js build es6=yes EXE=../$out/ffish.js >/dev/null"
cp tests/js/ffish.d.ts "$out/"

# The nets of Fairy-Stockfish 14.0.1 XQ (the name is the start of the SHA-256). Without them xiangqi and janggi
# would be some 500 Elo weaker. Hess passes them with EvalFile; the engine finds them beside itself.
nets=https://github.com/fairy-stockfish/Fairy-Stockfish/releases/download/fairy_sf_14_0_1_xq
curl -sfL -o "$out/xiangqi-83f16c17fe26.nnue" "$nets/xiangqi-83f16c17fe26.nnue"
curl -sfL -o "$out/janggi-85de3dae670a.nnue" "$nets/janggi-85de3dae670a.nnue"
(cd "$out" && sha256sum -c - <<'EOF'
83f16c17fe266f8d0904cb7cd8997777ee6a618a82b5d7fd32d52f570c760a25  xiangqi-83f16c17fe26.nnue
85de3dae670a7571011052c6a1cc93420b9f42f6c14ff558c6a484fb65cb4be0  janggi-85de3dae670a.nnue
EOF
)
# Fairy-Stockfish's commit: the latest one outside Hess's own files.
git log -1 --format=%H -- . ':!hess' ':!.github/workflows/hess.yml' > "$out/COMMIT"
(cd "$out" && sha256sum -- * > SHA256SUMS)
ls -la "$out"
