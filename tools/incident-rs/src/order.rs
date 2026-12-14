// The records of RIS Live come in the order they reach the recorder, and the messages of a few peers can come minutes after
// newer ones (13 December 2026: 18% of an hour of rrc00, 8 to 13 minutes late). The detectors expect the order of time: an
// incident ends a quarter of an hour of data after its latest update, so a message that comes after newer ones opens a second
// incident where the archive of RIPE RIS, in the order of time, has one. With a margin of M seconds the records wait here and
// go on in the order of their time, the records of the same second in the order they came: one goes on once a record at least
// M seconds newer has come. A record older than one that has already gone on goes on at once, as it would without the margin,
// and is counted. A record without a time takes the time of the one that came before it. With no margin (0) nothing waits.
// What still waits at the end of a file is kept for the next one (`save`, `load`): `run` writes it next to its state.
use crate::record::Clock;
use flate2::read::MultiGzDecoder;
use flate2::write::GzEncoder;
use std::cmp::Reverse;
use std::collections::BinaryHeap;
use std::fs::File;
use std::io::{BufRead, BufReader, BufWriter, Write};

#[derive(Default)]
pub struct Reorder {
    pub margin: i64,
    heap: BinaryHeap<Reverse<(i64, u64, Box<str>)>>,
    newest: i64,                       // the newest time that has come
    gone: i64,                         // the time of the last record that went on
    last: i64,                         // the time of the record before, for one without a time
    seq: u64,
    pub late: u64,                     // the records older than one that had already gone on
    pub most_late: i64,                // the most seconds a record came after a newer one
    clock: Clock,
}

// the text of the field "timestamp" of a record, as stream.py and mrt2records.py write it
fn time_of(line: &str) -> Option<&str> {
    let i = line.find("\"timestamp\"")? + 11;
    let rest = line[i..].trim_start().strip_prefix(':')?.trim_start().strip_prefix('"')?;
    Some(&rest[..rest.find('"')?])
}

impl Reorder {
    pub fn new(margin: i64) -> Reorder { Reorder { margin, ..Default::default() } }
    pub fn waiting(&self) -> usize { self.heap.len() }
    // with no margin and nothing waiting, the record goes on as it came
    pub fn passes(&self) -> bool { self.margin <= 0 && self.heap.is_empty() }

    pub fn push(&mut self, line: &str, go: &mut impl FnMut(&str)) {
        let t = match time_of(line).map(|s| self.clock.epoch(s)) { Some(t) if t > 0 => t, _ => self.last };
        self.last = t;
        if t > self.newest { self.newest = t; }
        if self.newest - t > self.most_late { self.most_late = self.newest - t; }
        if t < self.gone { self.late += 1; }
        self.seq += 1;
        self.heap.push(Reverse((t, self.seq, line.into())));
        while let Some(Reverse((t, _, _))) = self.heap.peek() {
            if *t + self.margin > self.newest { break; }
            let Reverse((t, _, line)) = self.heap.pop().unwrap();
            if t > self.gone { self.gone = t; }
            go(&line);
        }
    }
    // everything that waits, in the order of time
    pub fn drain(&mut self, go: &mut impl FnMut(&str)) {
        while let Some(Reverse((t, _, line))) = self.heap.pop() {
            if t > self.gone { self.gone = t; }
            go(&line);
        }
    }

    // what waits, in the order it would go on: a first line with the times, then "time<TAB>record" (gzip)
    pub fn save(&self, file: &str) -> std::io::Result<()> {
        let tmp = format!("{}.tmp", file);
        let mut out = BufWriter::with_capacity(1 << 20, GzEncoder::new(File::create(&tmp)?, flate2::Compression::fast()));
        writeln!(out, "{}\t{}\t{}", self.newest, self.gone, self.last)?;
        let mut waiting: Vec<&Reverse<(i64, u64, Box<str>)>> = self.heap.iter().collect();
        waiting.sort_by(|a, b| b.cmp(a));             // Reverse: the order in which they would go on
        for Reverse((t, _, line)) in waiting { writeln!(out, "{}\t{}", t, line)?; }
        out.into_inner().map_err(|e| e.into_error())?.finish()?.sync_all()?;
        std::fs::rename(&tmp, file)
    }
    pub fn load(&mut self, file: &str) -> std::io::Result<()> {
        let bad = || std::io::Error::new(std::io::ErrorKind::InvalidData, "not a file of the records that wait");
        let mut lines = BufReader::with_capacity(1 << 20, MultiGzDecoder::new(File::open(file)?)).lines();
        let head = lines.next().ok_or_else(bad)??;
        let v: Vec<i64> = head.split('\t').map(|x| x.parse().map_err(|_| bad())).collect::<Result<_, _>>()?;
        if v.len() != 3 { return Err(bad()); }
        (self.newest, self.gone, self.last) = (v[0], v[1], v[2]);
        for line in lines {
            let line = line?;
            let (t, rec) = line.split_once('\t').ok_or_else(bad)?;
            self.seq += 1;
            self.heap.push(Reverse((t.parse().map_err(|_| bad())?, self.seq, rec.into())));
        }
        Ok(())
    }
}
