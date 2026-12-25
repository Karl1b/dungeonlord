#!/bin/sh
# Baut beide WASM-Varianten und füllt dist/. Nötig: Rust mit Ziel wasm32-unknown-unknown und rust-src.
set -e
cd "$(dirname "$0")"
export RUSTC_BOOTSTRAP=1   # erlaubt -Z build-std auch mit stabilem Rust
T=wasm32-unknown-unknown
rm -rf dist && mkdir -p dist
cp web/* dist/
cd sim
L="-C link-arg"
RUSTFLAGS="-C target-feature=+atomics,+bulk-memory,+mutable-globals,+simd128 \
 $L=--shared-memory $L=--import-memory $L=--initial-memory=33554432 $L=--max-memory=268435456 \
 $L=--export=__stack_pointer $L=--export=__wasm_init_tls $L=--export=__tls_size $L=--export=__tls_align" \
 cargo build --release --lib --target $T --features threads --target-dir target/mt -Z build-std=std,panic_abort
cp target/mt/$T/release/sim.wasm ../dist/sim-threads.wasm
RUSTFLAGS="" cargo build --release --lib --target $T --target-dir target/st
cp target/st/$T/release/sim.wasm ../dist/sim-basis.wasm
ls -l ../dist
