// Ein Thread des Rust-Pools: eigener Stack und TLS, gemeinsamer Speicher.
const STACK = 1 << 20;

onmessage = async ({ data }) => {
  const { exports: x } = await WebAssembly.instantiate(data.module, { env: { memory: data.memory } });
  x.__stack_pointer.value = data.stack + STACK;
  x.__wasm_init_tls(data.tls);
  postMessage('bereit');
  x.thread_run();
};
