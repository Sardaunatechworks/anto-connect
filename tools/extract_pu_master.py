#!/usr/bin/env python3
"""
Deterministic Polling Unit Master Data Extractor for ANTO Connect (FR-06, FR-10, FR-20, OD-07).
Parses the supplied Jigawa State DOCX Polling Unit Directories (Dutse & Kiyawa LGAs) into
versioned, checksummed JSON and CSV master files with explicit verification status flags.
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
WARD_HEADING_RE = re.compile(
    r"^\s*(?P<num>\d+)\.\s*(?P<name>.+?)\s*Ward\s*\(Code:\s*(?P<code>\d{2}-\d{2}-\d{2})\)\s*[—\-–]\s*(?P<count>\d+)\s*Polling Units",
    re.IGNORECASE,
)
PU_CODE_RE = re.compile(r"^\d{2}-\d{2}-\d{2}-\d{3}$")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def parse_lga_docx(path: Path, expected_lga_code: str, lga_name: str) -> dict:
    file_hash = sha256_file(path)
    with zipfile.ZipFile(path) as zf:
        tree = ET.fromstring(zf.read("word/document.xml"))
    body = tree.find("w:body", NS)
    if body is None:
        raise ValueError(f"Missing w:body in {path}")

    wards: list[dict] = []
    current_ward_meta: dict | None = None

    for child in body:
        if child.tag.endswith("}p"):
            txt = normalize_whitespace(
                "".join(t.text for t in child.findall(".//w:t", NS) if t.text)
            )
            m = WARD_HEADING_RE.match(txt)
            if m:
                current_ward_meta = {
                    "ordinal": int(m.group("num")),
                    "name": normalize_whitespace(m.group("name")),
                    "code": m.group("code"),
                    "declared_pu_count": int(m.group("count")),
                    "polling_units": [],
                }
        elif child.tag.endswith("}tbl"):
            if current_ward_meta is None:
                raise ValueError(f"Encountered table before ward heading in {path}")
            rows = child.findall(".//w:tr", NS)
            for row in rows[1:]:
                cells = [
                    normalize_whitespace(
                        "".join(t.text for t in tc.findall(".//w:t", NS) if t.text)
                    )
                    for tc in row.findall(".//w:tc", NS)
                ]
                if len(cells) < 2:
                    continue
                pu_code, pu_name = cells[0], cells[1]
                if not PU_CODE_RE.match(pu_code):
                    raise ValueError(f"Invalid PU code '{pu_code}' in {path}")
                if not pu_code.startswith(current_ward_meta["code"] + "-"):
                    raise ValueError(
                        f"PU code '{pu_code}' does not match parent ward '{current_ward_meta['code']}'"
                    )

                is_placeholder = (
                    "unlisted" in pu_name.lower() or "verify via inec" in pu_name.lower()
                )
                current_ward_meta["polling_units"].append(
                    {
                        "code": pu_code,
                        "name": pu_name,
                        "display_label": f"{pu_code} — {pu_name}",
                        "verification_status": (
                            "unverified_placeholder" if is_placeholder else "verified"
                        ),
                    }
                )
            if len(current_ward_meta["polling_units"]) != current_ward_meta["declared_pu_count"]:
                raise ValueError(
                    f"Ward {current_ward_meta['code']} declared {current_ward_meta['declared_pu_count']} "
                    f"PUs but table had {len(current_ward_meta['polling_units'])}"
                )
            wards.append(current_ward_meta)
            current_ward_meta = None

    return {
        "code": expected_lga_code,
        "name": lga_name,
        "source_file": path.name,
        "source_sha256": file_hash,
        "ward_count": len(wards),
        "pu_count": sum(len(w["polling_units"]) for w in wards),
        "verified_pu_count": sum(
            1
            for w in wards
            for pu in w["polling_units"]
            if pu["verification_status"] == "verified"
        ),
        "placeholder_pu_count": sum(
            1
            for w in wards
            for pu in w["polling_units"]
            if pu["verification_status"] != "verified"
        ),
        "wards": wards,
    }


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    dutse_doc = root / "Dutse LGA Polling Units Directory - Jigawa State.docx"
    kiyawa_doc = root / "Kiyawa LGA Polling Units Directory - Jigawa State.docx"

    dutse = parse_lga_docx(dutse_doc, "17-06", "Dutse")
    kiyawa = parse_lga_docx(kiyawa_doc, "17-19", "Kiyawa")

    master = {
        "schema_version": "1.0.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "organization": {
            "code": "AGCN-CENTRAL",
            "name": "ANTO Grassroots Coordination Network (Central Secretariat)",
        },
        "state": {
            "code": "17",
            "name": "Jigawa",
            "lgas": [dutse, kiyawa],
        },
        "summary": {
            "lga_count": 2,
            "ward_count": dutse["ward_count"] + kiyawa["ward_count"],
            "pu_count": dutse["pu_count"] + kiyawa["pu_count"],
            "verified_pu_count": dutse["verified_pu_count"] + kiyawa["verified_pu_count"],
            "placeholder_pu_count": dutse["placeholder_pu_count"] + kiyawa["placeholder_pu_count"],
        },
    }

    out_dir = root / "data" / "master"
    out_dir.mkdir(parents=True, exist_ok=True)

    json_path = out_dir / "jigawa_agcn_locations_v1.json"
    csv_path = out_dir / "jigawa_agcn_polling_units_v1.csv"

    json_bytes = (json.dumps(master, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    json_path.write_bytes(json_bytes)

    with csv_path.open("w", newline="", encoding="utf-8") as cf:
        writer = csv.writer(cf)
        writer.writerow(
            [
                "state_code",
                "state_name",
                "lga_code",
                "lga_name",
                "ward_code",
                "ward_name",
                "pu_code",
                "pu_name",
                "verification_status",
                "source_file",
            ]
        )
        for lga in master["state"]["lgas"]:
            for ward in lga["wards"]:
                for pu in ward["polling_units"]:
                    writer.writerow(
                        [
                            "17",
                            "Jigawa",
                            lga["code"],
                            lga["name"],
                            ward["code"],
                            ward["name"],
                            pu["code"],
                            pu["name"],
                            pu["verification_status"],
                            lga["source_file"],
                        ]
                    )

    print("Master data extracted successfully:")
    print(json.dumps(master["summary"], indent=2))
    print(f"JSON: {json_path} (SHA256: {sha256_file(json_path)})")
    print(f"CSV:  {csv_path} (SHA256: {sha256_file(csv_path)})")


if __name__ == "__main__":
    main()
