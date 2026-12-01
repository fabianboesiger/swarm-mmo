//! Stamps the module with `MODULE_BUILD_ID`, a hash of everything under `src/`.
//!
//! `migration_update` uses it to run once per deployed build: any client can call that
//! reducer (see the note on it in migrations.rs), and each run scans several whole tables,
//! so after the first call for a given build the rest are no-ops.

use std::collections::hash_map::DefaultHasher;
use std::hash::Hasher;
use std::path::Path;

fn hash_dir(dir: &Path, h: &mut DefaultHasher) {
    let mut entries: Vec<_> = std::fs::read_dir(dir)
        .expect("read src dir")
        .map(|e| e.expect("dir entry").path())
        .collect();
    entries.sort();
    for path in entries {
        if path.is_dir() {
            hash_dir(&path, h);
        } else {
            h.write(path.to_string_lossy().as_bytes());
            h.write(&std::fs::read(&path).expect("read source file"));
        }
    }
}

fn main() {
    println!("cargo:rerun-if-changed=src");
    let mut h = DefaultHasher::new();
    hash_dir(Path::new("src"), &mut h);
    println!("cargo:rustc-env=MODULE_BUILD_ID={:016x}", h.finish());
}
