"""Flag repeated contact details in a local CSV without printing personal data."""
import argparse
import csv
import json
import re
import sys

ALIASES = {"email": "email", "correo": "email", "phone": "phone",
           "telefono": "phone", "teléfono": "phone"}


def normalize(field, value):
    value = value.strip()
    if field == "email":
        return value.casefold() if re.fullmatch(r"[^@\s]+@[^@\s]+", value) else None
    number = re.sub(r"[ ().-]", "", value)
    if re.fullmatch(r"[0-9]{8}", number):
        return "+502" + number
    if re.fullmatch(r"502[0-9]{8}", number):
        return "+" + number
    return number if re.fullmatch(r"\+[1-9][0-9]{7,14}", number) else None


def review(stream):
    rows = csv.reader(stream, strict=True)
    header = next(rows, [])
    columns = [(i, ALIASES[name.strip().casefold()]) for i, name in enumerate(header)
               if name.strip().casefold() in ALIASES]
    if not columns or len({field for _, field in columns}) != len(columns):
        raise ValueError("Use one email or phone column, or one of each.")
    first = {}
    flags = []
    count = 0
    for row in rows:
        if not row:
            continue
        count += 1
        if len(row) != len(header):
            raise ValueError(f"Wrong column count in record {count}.")
        matches = {}
        usable = False
        for index, field in columns:
            key = normalize(field, row[index])
            if key is None:
                continue
            usable = True
            prior = first.setdefault((field, key), count)
            if prior != count:
                matches[field] = prior
        if matches:
            flags.append({"record": count, "matches": matches})
        elif not usable:
            flags.append({"record": count, "no_usable_contact": True})
    return {"records": count, "flags": flags}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file")
    args = parser.parse_args()
    try:
        with open(args.csv_file, encoding="utf-8-sig", newline="") as source:
            result = review(source)
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
