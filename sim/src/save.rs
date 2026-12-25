//! Spielstand: dieselbe Funktion liest und schreibt, damit beide Richtungen nie auseinanderlaufen.
//! Alte Formate werden nicht übernommen: Ändert sich der Aufbau, VERSION erhöhen.

pub const VERSION: u32 = 16;
const MAGIC: u32 = 0x4c44_5331; // "1SDL"

pub struct Ar {
    pub buf: Vec<u8>,
    pos: usize,
    pub load: bool,
    pub ok: bool,
}

impl Ar {
    pub fn writer() -> Ar {
        let mut a = Ar { buf: vec![], pos: 0, load: false, ok: true };
        MAGIC.clone().io(&mut a);
        VERSION.clone().io(&mut a);
        a
    }
    pub fn finish(mut self) -> Vec<u8> {
        let h = fnv(&self.buf);
        self.buf.extend(h.to_le_bytes());
        self.buf
    }
    /// None bei fremder oder beschädigter Datei und bei jedem anderen Format.
    pub fn reader(mut buf: Vec<u8>) -> Option<Ar> {
        if buf.len() < 16 {
            return None;
        }
        let tail = buf.split_off(buf.len() - 4);
        if fnv(&buf).to_le_bytes() != tail[..] {
            return None;
        }
        let mut a = Ar { buf, pos: 0, load: true, ok: true };
        let (mut m, mut v) = (0u32, 0u32);
        m.io(&mut a);
        v.io(&mut a);
        (m == MAGIC && v == VERSION).then_some(a)
    }
    fn raw(&mut self, b: &mut [u8]) {
        if !self.load {
            self.buf.extend_from_slice(b);
        } else if self.pos + b.len() <= self.buf.len() {
            b.copy_from_slice(&self.buf[self.pos..self.pos + b.len()]);
            self.pos += b.len();
        } else {
            self.ok = false;
        }
    }
    pub fn at_end(&self) -> bool {
        self.pos == self.buf.len()
    }
}

fn fnv(b: &[u8]) -> u32 {
    b.iter().fold(0x811c_9dc5, |h, &v| (h ^ v as u32).wrapping_mul(0x0100_0193))
}

pub trait Io {
    fn io(&mut self, a: &mut Ar);
}
macro_rules! num { ($($t:ty)*) => { $(impl Io for $t {
    fn io(&mut self, a: &mut Ar) { let mut b = self.to_le_bytes(); a.raw(&mut b); *self = <$t>::from_le_bytes(b); }
})* } }
num!(u8 u16 i16 u32 i32 f32);
impl Io for bool {
    fn io(&mut self, a: &mut Ar) {
        let mut b = *self as u8;
        b.io(a);
        *self = b != 0;
    }
}
impl<T: Io + Default> Io for Vec<T> {
    fn io(&mut self, a: &mut Ar) {
        let mut n = self.len() as u32;
        n.io(a);
        if a.load {
            self.clear();
            for _ in 0..n {
                if !a.ok {
                    break;
                }
                let mut v = T::default();
                v.io(a);
                self.push(v);
            }
        } else {
            self.iter_mut().for_each(|v| v.io(a));
        }
    }
}
impl<T: Io, const K: usize> Io for [T; K] {
    fn io(&mut self, a: &mut Ar) {
        self.iter_mut().for_each(|v| v.io(a));
    }
}
#[macro_export]
macro_rules! io_fields { ($a:expr, $s:expr; $($f:ident)*) => { $($crate::save::Io::io(&mut $s.$f, $a);)* } }
