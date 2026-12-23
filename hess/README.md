# Fairy-Stockfish for Hess

This branch is Fairy-Stockfish at a fixed commit, plus this folder and `.github/workflows/hess.yml`, nothing else.
It builds, from the same code, the engine (Linux, static, and Windows) and ffish.js, the rules
[Hess](https://github.com/corzani/hess) uses in its page, so the two always agree.

- `hess/build.sh` builds everything into `hess/out/` (Podman; the builds run without network, the machine is
  `hess/Containerfile`, pinned). It also fetches the xiangqi and janggi nets of Fairy-Stockfish 14.0.1 XQ, checked
  against their SHA-256.
- `hess/agree.mjs` plays games in every variant and checks, at every position, that the engine's legal moves
  (`go perft 1`) are ffish's and that the engine's move is legal for ffish.
- On GitHub every push builds and checks (Linux and Windows); a tag `Fairy-Stockfish-YYYY-MM-DD` (the date of
  Fairy-Stockfish's commit) publishes the release.

To move to a newer Fairy-Stockfish: rebase this branch on it, push, and tag it once the checks pass.
Licence: GPL-3.0, as Fairy-Stockfish.
