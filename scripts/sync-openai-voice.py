"""Update the shared OpenAI rule source from the official ChatGPT Voice snapshot."""

import json
import re
import sys
from datetime import UTC, datetime
from ipaddress import ip_network
from pathlib import Path
from urllib.request import urlopen

URL = "https://openai.com/chatgpt-voice.json"
MARKER = f"# ChatGPT Voice IP Ranges · {URL} · "
ROOT = Path(__file__).resolve().parent.parent


def parse_timestamp(value):
    timestamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if timestamp.tzinfo is None:
        raise ValueError("Snapshot timestamp must include a timezone")
    return timestamp.astimezone(UTC)


def parse_snapshot(snapshot):
    timestamp = parse_timestamp(snapshot["creationTime"])
    prefixes = snapshot["prefixes"]
    if not isinstance(prefixes, list) or not prefixes:
        raise ValueError("Official snapshot must contain a non-empty prefixes list")

    networks = set()
    for entry in prefixes:
        if not isinstance(entry, dict) or len(entry) != 1:
            raise ValueError(f"Invalid official prefix: {entry!r}")
        key, value = next(iter(entry.items()))
        if not isinstance(value, str) or "/" not in value:
            raise ValueError(f"Invalid CIDR: {value!r}")
        network = ip_network(value)
        if key != f"ipv{network.version}Prefix" or not network.is_global:
            raise ValueError(f"Invalid official prefix: {entry!r}")
        if network in networks:
            raise ValueError(f"Duplicate official prefix: {network}")
        networks.add(network)
    return timestamp, networks


def read_rules(path):
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    indexes = [i for i, line in enumerate(lines) if line.startswith(MARKER)]
    if len(indexes) != 1:
        raise ValueError(f"{path}: expected one voice section")
    index = indexes[0]
    timestamp = parse_timestamp(lines[index].removeprefix(MARKER).strip())
    pattern = re.compile(r"(IP-CIDR6?),([^,]+),no-resolve")
    networks = set()
    for line in lines[index + 1 :]:
        match = pattern.fullmatch(line.rstrip("\n"))
        if not match:
            raise ValueError(
                f"{path}: unexpected entry in voice section: {line.strip()!r}"
            )
        kind, value = match.groups()
        network = ip_network(value)
        expected_kind = "IP-CIDR" if network.version == 4 else "IP-CIDR6"
        if kind != expected_kind or "/" not in value or network in networks:
            raise ValueError(
                f"{path}: invalid or duplicate voice rule: {line.strip()!r}"
            )
        networks.add(network)
    if not networks:
        raise ValueError(f"{path}: empty voice section")
    return "".join(lines[:index]), timestamp, networks


def update_header(head, update_date):
    head, count = re.subn(
        r"(?m)^# UPDATED: \d{4}-\d{2}-\d{2}$", f"# UPDATED: {update_date}", head
    )
    if count != 1:
        raise ValueError("Expected one UPDATED field")
    return head


def sync(snapshot, root=ROOT):
    timestamp, official = parse_snapshot(snapshot)
    path = root / "rules/src/openai.list"
    head, local_time, existing = read_rules(path)
    snapshot_time = timestamp.isoformat().replace("+00:00", "Z")
    print(
        f"{path}: {local_time.isoformat()} -> {snapshot_time}, "
        f"+{len(official - existing)} / -{len(existing - official)} CIDRs"
    )
    if timestamp <= local_time:
        if timestamp < local_time:
            print("Official snapshot is older")
        elif official != existing:
            print("CIDRs differ at the same snapshot timestamp")
        print("No update: the official snapshot must be newer than the local snapshot.")
        return

    head = update_header(head, datetime.now(UTC).date().isoformat())
    ordered = sorted(
        official, key=lambda net: (net.version, net.network_address, net.prefixlen)
    )
    rows = [
        f"{'IP-CIDR' if net.version == 4 else 'IP-CIDR6'},{net},no-resolve"
        for net in ordered
    ]
    path.write_text(
        head + MARKER + snapshot_time + "\n" + "\n".join(rows) + "\n", encoding="utf-8"
    )
    print(f"Updated {path} to {snapshot_time} ({len(official)} CIDRs).")


def main():
    try:
        with urlopen(URL, timeout=30) as response:
            snapshot = json.load(response)
        sync(snapshot)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        print(f"OpenAI voice sync failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
