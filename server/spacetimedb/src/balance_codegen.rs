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

use crate::promo::{days_from_civil, FixedPromo, IrregularPromo, PromoStart, DAY_MS, HOUR_MS};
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
        "f64[]" => {
            let items: Vec<String> = value
                .as_array()
                .expect("array value")
                .iter()
                .map(|v| f64_literal(v.as_f64().expect("number item")))
                .collect();
            format!(
                "pub const {name}: [f64; {}] = [{}];",
                items.len(),
                items.join(", ")
            )
        }
        "promo_fixed" => {
            let rows: Vec<String> = parse_promo_fixed(name, value)
                .iter()
                .map(|p| {
                    let start = match p.start {
                        PromoStart::Yearly { month, day, minute_of_day } => format!(
                            "PromoStart::Yearly {{ month: {month}, day: {day}, minute_of_day: {minute_of_day} }}"
                        ),
                        PromoStart::At(ms) => format!("PromoStart::At({ms})"),
                    };
                    format!("    FixedPromo {{ id: {:?}, start: {start}, duration_ms: {} }},", p.id, p.duration_ms)
                })
                .collect();
            let body = if rows.is_empty() { String::new() } else { format!("\n{}\n", rows.join("\n")) };
            format!("pub const {name}: [FixedPromo; {}] = [{body}];", rows.len())
        }
        "promo_irregular" => format!("pub const {name}: IrregularPromo = {:?};", parse_promo_irregular(name, value)),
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

/// Longest a promotion may run, in hours: the cap client/src/promoSchedule.ts applies, which
/// keeps a yearly promotion from overlapping its own next occurrence.
const MAX_PROMO_HOURS: i64 = 30 * 24;

fn is_leap(y: i64) -> bool {
    (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
}

fn month_len(y: i64, m: i64) -> i64 {
    match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if is_leap(y) => 29,
        2 => 28,
        _ => 0,
    }
}

/// Digits at `idx` of `s` and the separators at `seps`, or a panic naming the expected shape.
fn digits(what: &str, s: &str, len: usize, seps: &[(usize, u8)], example: &str) -> Vec<i64> {
    let b = s.as_bytes();
    let ok = b.len() == len
        && seps.iter().all(|&(i, c)| b[i] == c)
        && (0..len).filter(|i| !seps.iter().any(|&(j, _)| j == *i)).all(|i| b[i].is_ascii_digit());
    assert!(ok, "{what}: `{s}` must look like {example}");
    s.split(|c: char| !c.is_ascii_digit()).filter(|p| !p.is_empty()).map(|p| p.parse().expect("digits")).collect()
}

/// `YYYY-MM-DDTHH:mmZ` as Unix milliseconds. Panics on anything else, including a date that
/// does not exist, so a bad edit fails `cargo test` instead of shipping. Same rules as
/// `parseUtcInstant` in client/src/promoSchedule.ts.
pub(crate) fn parse_utc_instant(what: &str, s: &str) -> i64 {
    let v = digits(what, s, 17, &[(4, b'-'), (7, b'-'), (10, b'T'), (13, b':'), (16, b'Z')], "2026-12-15T00:00Z");
    let (y, mo, d, h, mi) = (v[0], v[1], v[2], v[3], v[4]);
    assert!(d >= 1 && d <= month_len(y, mo) && h <= 23 && mi <= 59, "{what}: `{s}` is not a real date");
    ((days_from_civil(y, mo, d) * 24 + h) * 60 + mi) * 60_000
}

/// `MM-DDTHH:mm`, every year. 02-29 is refused: it would not occur in most years.
fn parse_yearly(what: &str, s: &str) -> PromoStart {
    let v = digits(what, s, 11, &[(2, b'-'), (5, b'T'), (8, b':')], "02-14T00:00");
    let (month, day, h, mi) = (v[0], v[1], v[2], v[3]);
    assert!(
        day >= 1 && day <= month_len(2025, month) && h <= 23 && mi <= 59,
        "{what}: `{s}` is not a date that occurs every year"
    );
    PromoStart::Yearly { month, day, minute_of_day: h * 60 + mi }
}

fn int(what: &str, v: &Value) -> i64 {
    v.as_i64().filter(|&n| n >= 1).unwrap_or_else(|| panic!("{what} must be a positive integer"))
}

fn hours(what: &str, v: &Value) -> i64 {
    let h = int(what, v);
    assert!(h <= MAX_PROMO_HOURS, "{what} is longer than {MAX_PROMO_HOURS} hours");
    h * HOUR_MS
}

/// A `promo_fixed` list, validated. Extra keys (a sale's `bonus_pct`) are TypeScript's.
pub(crate) fn parse_promo_fixed(name: &str, value: &Value) -> Vec<FixedPromo> {
    let mut seen = std::collections::HashSet::new();
    value
        .as_array()
        .unwrap_or_else(|| panic!("{name} must be a list"))
        .iter()
        .map(|e| {
            let id = e["id"].as_str().unwrap_or_else(|| panic!("{name}: every entry needs an id"));
            let slug = !id.is_empty()
                && !id.starts_with("irregular")
                && id.split('-').all(|p| !p.is_empty() && p.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()));
            assert!(slug, "{name}.{id}: id must be a lowercase slug not starting with irregular");
            assert!(seen.insert(id.to_string()), "{name}: duplicate id {id}");
            let what = format!("{name}.{id}");
            let start = match (e["yearly"].as_str(), e["at"].as_str()) {
                (Some(y), None) => parse_yearly(&format!("{what}.yearly"), y),
                (None, Some(at)) => PromoStart::At(parse_utc_instant(&format!("{what}.at"), at)),
                _ => panic!("{what} needs exactly one of yearly or at"),
            };
            // The generated file holds `&'static str`; leaking is fine in a test-only generator.
            let id: &'static str = Box::leak(id.to_string().into_boxed_str());
            FixedPromo { id, start, duration_ms: hours(&format!("{what}.duration_hours"), &e["duration_hours"]) }
        })
        .collect()
}

/// A `promo_irregular` object, validated. Extra keys (a sale's `bonus_pct`) are TypeScript's.
pub(crate) fn parse_promo_irregular(name: &str, v: &Value) -> IrregularPromo {
    let enabled = v["enabled"].as_bool().unwrap_or_else(|| panic!("{name}.enabled must be true or false"));
    let cycle_days = int(&format!("{name}.cycle_days"), &v["cycle_days"]);
    let duration_ms = hours(&format!("{name}.duration_hours"), &v["duration_hours"]);
    let min_gap_days = int(&format!("{name}.min_gap_days"), &v["min_gap_days"]);
    let offset_slots = cycle_days * 24 - duration_ms / HOUR_MS - min_gap_days * 24 + 1;
    assert!(offset_slots >= 1, "{name}.cycle_days is too short for duration_hours plus min_gap_days");
    let salt = v.get("salt").map_or(0, |s| s.as_u64().filter(|&n| n < 1 << 31).unwrap_or_else(|| panic!("{name}.salt must be 0 to 2^31-1"))) as u32;
    let attempts = v.get("attempts").map_or(1, |a| int(&format!("{name}.attempts"), a)) as u32;
    IrregularPromo {
        enabled,
        anchor_ms: parse_utc_instant(&format!("{name}.anchor"), v["anchor"].as_str().unwrap_or_default()),
        cycle_ms: cycle_days * DAY_MS,
        duration_ms,
        min_gap_ms: min_gap_days * DAY_MS,
        offset_slots,
        salt,
        attempts,
    }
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
        String::new(),
        "use crate::promo::{FixedPromo, IrregularPromo, PromoStart};".to_string(),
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

/// Every sale and invite campaign window from 2026 to 2031, for
/// `promoCalendar.parity.test.ts`. Scanned hourly, the same way the TypeScript test scans.
#[test]
fn promo_calendar_fixture_is_current() {
    let from = parse_utc_instant("t", "2026-01-01T00:00Z");
    let to = parse_utc_instant("t", "2031-01-01T00:00Z");
    let mut sale_rows: Vec<Value> = Vec::new();
    let mut campaign_rows: Vec<Value> = Vec::new();
    let mut t = from;
    while t < to {
        let row = |a: crate::promo::Active| serde_json::json!({ "id": a.id, "startMs": a.start, "endMs": a.end });
        if let Some(a) = crate::promo::active_sale(t).map(row) {
            if sale_rows.last() != Some(&a) { sale_rows.push(a); }
        }
        if let Some(a) = crate::promo::active_invite_campaign(t).map(row) {
            if campaign_rows.last() != Some(&a) { campaign_rows.push(a); }
        }
        t += HOUR_MS;
    }
    let mut json = serde_json::to_string_pretty(&serde_json::json!({
        "fromMs": from,
        "toMs": to,
        "sales": sale_rows,
        "campaigns": campaign_rows,
    }))
    .expect("json");
    json.push('\n');
    write_or_assert(&shared_path("fixtures/promo-calendar.json"), json);
}

#[test]
fn utc_instant_parses_known_dates() {
    assert_eq!(parse_utc_instant("t", "1970-01-01T00:00Z"), 0);
    assert_eq!(parse_utc_instant("t", "2026-11-27T00:00Z"), 1_795_737_600_000);
    assert_eq!(parse_utc_instant("t", "2024-02-29T12:30Z"), 1_709_209_800_000);
}

#[test]
#[should_panic(expected = "not a real date")]
fn utc_instant_rejects_a_missing_day() {
    parse_utc_instant("t", "2026-02-29T00:00Z");
}

#[test]
#[should_panic(expected = "must look like")]
fn utc_instant_rejects_a_bad_shape() {
    parse_utc_instant("t", "2026-12-15 00:00");
}

#[test]
#[should_panic(expected = "occurs every year")]
fn yearly_rejects_a_leap_day() {
    parse_yearly("t", "02-29T00:00");
}

#[test]
fn balance_rs_is_current() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src/balance.rs");
    write_or_assert(&path, render_balance_rs(&spec()));
}
