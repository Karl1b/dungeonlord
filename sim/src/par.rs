//! Parallele Schleife mit identischem Ergebnis bei jeder Thread-Zahl.

#[cfg(feature = "threads")]
mod imp {
    use rayon::prelude::*;
    use rayon::{ThreadBuilder, ThreadPool, ThreadPoolBuilder};
    use std::sync::{Mutex, OnceLock};

    static POOL: OnceLock<ThreadPool> = OnceLock::new();
    static QUEUE: Mutex<Vec<ThreadBuilder>> = Mutex::new(Vec::new());

    /// Legt den Pool an. Die Threads startet der Host (Web Worker) über `run_thread`.
    pub fn init(n: usize) {
        let pool = ThreadPoolBuilder::new()
            .num_threads(n)
            .spawn_handler(|t| {
                QUEUE.lock().unwrap().push(t);
                Ok(())
            })
            .build()
            .unwrap();
        let _ = POOL.set(pool);
    }

    pub fn run_thread() {
        let t = QUEUE.lock().unwrap().pop();
        if let Some(t) = t {
            t.run();
        }
    }

    pub fn each_mut<T: Send>(par: bool, min: usize, v: &mut [T], f: impl Fn(usize, &mut T) + Sync + Send) {
        match POOL.get() {
            Some(p) if par => p.install(|| {
                v.par_iter_mut().with_min_len(min).enumerate().for_each(|(i, t)| f(i, t))
            }),
            _ => v.iter_mut().enumerate().for_each(|(i, t)| f(i, t)),
        }
    }
}

#[cfg(not(feature = "threads"))]
mod imp {
    pub fn each_mut<T>(_par: bool, _min: usize, v: &mut [T], f: impl Fn(usize, &mut T)) {
        v.iter_mut().enumerate().for_each(|(i, t)| f(i, t));
    }
}

pub use imp::*;
