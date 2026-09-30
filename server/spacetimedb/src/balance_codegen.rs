//! Renders `src/balance.rs` from `shared/balance.json`, the one place a balance scalar is
//! authored. `UPDATE_FIXTURES=1 cargo test` writes it; otherwise `balance_rs_is_current`
//! fails while the checked-in file is stale, exactly like the four `shared/*.json` fixtures.
//!
//! Test-only, so `serde_json` stays a dev-dependency and never enters the wasm module. The
//! TypeScript mirror (`client/src/balance.generated.ts`) is rendered from the same JSON by
//! `client/scripts/generate-balance.mjs`.
//!
//! `shared/` is not part of the Docker build context, which is why both generated files are
//! checked in rather than produced by a build script.

use serde_json::Value;

use crate::tests::{shared_path, write_or_assert};

/// An `f64` that reads as one: `4` would be an integer literal in Rust.
fn f64_literal(v: f64) -> String {
    if v.fract() == 0.0 { format!("{v:.1}") } else { format!("{v}") }
}

/// A leaf as a Rust type and expression, or `None` when the entry declares itself
/// TypeScript-only.
fn rust_decl(name: &str, entry: &Value) -> Option<String> {
    let sides = entry.get("sides");
    if let Some(sides) = sides {
        let listed = sides.as_array().expect("sides must be an array");
        if !listed.iter().any(|s| s == "rust") {
            return None;
        }
    }
    let ty = entry["type"].as_str().expect("every entry needs a type");
    let value = &entry["value"];
    Some(match ty {
        "named" => {
            let path = entry["rust"].as_str().expect("a named entry needs a rust path");
            format!("pub const {name}: f64 = {path};")
        }
        "f64" => {
            let v = value.as_f64().expect("f64 value");
            format!("pub const {name}: f64 = {};", f64_literal(v))
        }
        "str" => format!("pub const {name}: &str = {};", json_string(value)),
        "bytes" => format!("pub const {name}: &[u8] = b{};", json_string(value)),
        "u32[]" => {
            let items: Vec<String> = value
                .as_array()
                .expect("array value")
                .iter()
                .map(|v| v.as_i64().expect("integer item").to_string())
                .collect();
            format!(
                "pub const {name}: [u32; {}] = [{}];",
                items.len(),
                items.join(", ")
            )
        }
        "map<u8,u64>" => {
            let default = entry["default"].as_i64().expect("a map needs a default");
            let mut arms: Vec<String> = value
                .as_object()
                .expect("map value")
                .iter()
                .map(|(k, v)| format!("        {k} => {},", v.as_i64().expect("integer value")))
                .collect();
            arms.push(format!("        _ => {default},"));
            format!(
                "pub fn {}(key: u8) -> u64 {{\n    match key {{\n{}\n    }}\n}}",
                name.to_lowercase(),
                arms.join("\n"),
            )
        }
        // Every remaining tag is an integer type, emitted verbatim.
        _ => {
            let v = value.as_i64().expect("integer value");
            format!("pub const {name}: {ty} = {v};")
        }
    })
}

fn json_string(value: &Value) -> String {
    format!("{:?}", value.as_str().expect("string value"))
}

/// `F_` + `probes_gt` → `F_PROBES_GT`.
fn member_name(prefix: &str, key: &str) -> String {
    format!("{prefix}{}", key.to_uppercase())
}

/// Prose as a `///` block, wrapped at the same width the hand-written comments use.
fn doc_comment(text: &str) -> Vec<String> {
    let mut lines = Vec::new();
    let mut line = String::new();
    for word in text.split_whitespace() {
        if !line.is_empty() && line.len() + 1 + word.len() > 92 {
            lines.push(format!("/// {line}"));
            line = word.to_string();
        } else if line.is_empty() {
            line = word.to_string();
        } else {
            line.push(' ');
            line.push_str(word);
        }
    }
    if !line.is_empty() {
        lines.push(format!("/// {line}"));
    }
    lines
}

fn section(name: &str) -> String {
    let bar = "─".repeat(70usize.saturating_sub(name.chars().count()));
    format!("// ── {name} {bar}")
}

pub fn render_balance_rs(spec: &Value) -> String {
    let mut out: Vec<String> = vec![
        "//! @generated from shared/balance.json — do not edit by hand.".to_string(),
        "//!".to_string(),
        "//! Run `UPDATE_FIXTURES=1 cargo test` after editing that file. `balance_rs_is_current`"
            .to_string(),
        "//! fails while this file is stale, and the same JSON generates the TypeScript mirror in"
            .to_string(),
        "//! client/src/balance.generated.ts, so the two cannot drift.".to_string(),
        "//!".to_string(),
        "//! Most values are consumed through the aliases in lib.rs, which is where their".to_string(),
        "//! documentation lives.".to_string(),
        "#![allow(dead_code)]".to_string(),
    ];

    for (group, body) in spec["groups"].as_object().expect("groups").iter() {
        out.push(String::new());
        out.push(section(group));
        if let Some(doc) = body.get("doc").and_then(Value::as_str) {
            out.push("//".to_string());
            for line in doc_comment(doc) {
                out.push(line.replacen("///", "//", 1));
            }
        }
        out.push(String::new());
        for (name, entry) in body["values"].as_object().expect("values").iter() {
            let Some(decl) = rust_decl(name, entry) else { continue };
            if let Some(note) = entry.get("note").and_then(Value::as_str) {
                out.extend(doc_comment(note));
            }
            out.push(decl);
        }
    }

    for (group, body) in spec["enums"].as_object().expect("enums").iter() {
        out.push(String::new());
        out.push(section(group));
        if let Some(doc) = body.get("doc").and_then(Value::as_str) {
            out.push("//".to_string());
            for line in doc_comment(doc) {
                out.push(line.replacen("///", "//", 1));
            }
        }
        out.push(String::new());
        let ty = body["type"].as_str().expect("an enum needs a type");
        let prefix = body["prefix"].as_str().expect("an enum needs a prefix");
        let members = body["members"].as_object().expect("members");
        for (key, member) in members.iter() {
            let name = member_name(prefix, key);
            let value = &member["value"];
            if ty == "str" {
                out.push(format!("pub const {name}: &str = {};", json_string(value)));
            } else {
                out.push(format!(
                    "pub const {name}: {ty} = {};",
                    value.as_i64().expect("integer value")
                ));
            }
        }
        let priced: Vec<(&String, &Value)> =
            members.iter().filter(|(_, m)| m.get("cpu").is_some()).collect();
        if !priced.is_empty() {
            out.push(String::new());
            out.extend(doc_comment(
                "Every priced action: its id in the client registry, its wire op, and the CPU one \
                 body costs. `action_cpu_cost` in lib.rs reads it, and the client's \
                 `ACTION_CPU_COST` is generated from the same rows.",
            ));
            out.push(format!(
                "pub const ACTION_CPU_COSTS: [(&str, u8, u32); {}] = [",
                priced.len()
            ));
            for (key, member) in priced {
                out.push(format!(
                    "    (\"{key}\", {}, {}),",
                    member["value"].as_i64().expect("integer value"),
                    member["cpu"].as_i64().expect("integer cpu"),
                ));
            }
            out.push("];".to_string());
        }
        let boosts: Vec<(&String, &Value)> =
            members.iter().filter(|(_, m)| m.get("price_credits").is_some()).collect();
        if !boosts.is_empty() {
            out.push(String::new());
            out.extend(doc_comment(
                "Every boost kind for sale: (kind, price in credits, hours, multiplier in \
                 percent). `boost_spec` in lib.rs reads it, and the client's `BOOSTS` is \
                 generated from the same rows.",
            ));
            out.push(format!("pub const BOOSTS: [(u8, u64, u64, u32); {}] = [", boosts.len()));
            for (_, member) in boosts {
                let int = |field: &str| member[field].as_i64().unwrap_or_else(|| panic!("integer {field}"));
                out.push(format!(
                    "    ({}, {}, {}, {}),",
                    int("value"),
                    int("price_credits"),
                    int("hours"),
                    int("multiplier_pct"),
                ));
            }
            out.push("];".to_string());
        }
    }

    out.push(String::new());
    out.join("\n")
}

/// The authored spec.
fn spec() -> Value {
    let json = std::fs::read_to_string(shared_path("balance.json"))
        .expect("shared/balance.json must be readable");
    serde_json::from_str(&json).expect("shared/balance.json must be valid JSON")
}

#[test]
fn balance_rs_is_current() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src/balance.rs");
    write_or_assert(&path, render_balance_rs(&spec()));
}
