"""Extract Space Quest 6 SCI32 messages from the supported Steam data."""
import argparse
import csv
import struct
from pathlib import Path


def unpack_lzs(data, size):
    offset = 0

    def bits(count):
        nonlocal offset
        first = offset // 8
        offset += count
        if offset > len(data) * 8:
            raise ValueError("Truncated LZS stream")
        value = int.from_bytes(data[first:(offset + 7) // 8], "big")
        return (value >> (-offset % 8)) & ((1 << count) - 1)

    output = bytearray()
    while len(output) < size:
        if not bits(1):
            output.append(bits(8))
            continue
        distance = bits(7 if bits(1) else 11)
        length = 2 + bits(2)
        if length == 5:
            length += bits(2)
            if length == 8:
                while True:
                    extra = bits(4)
                    length += extra
                    if extra != 15:
                        break
        if not 0 < distance <= len(output) or len(output) + length > size:
            raise ValueError("Invalid LZS backreference")
        for _ in range(length):
            output.append(output[-distance])
    return bytes(output)


def resources(root, wanted):
    index = (root / "RESOURCE.MAP").read_bytes()
    directory = {}
    for position in range(0, len(index), 3):
        kind, start = struct.unpack_from("<BH", index, position)
        directory[kind] = start
        if kind == 255:
            break
    kinds = list(directory)
    start = directory[wanted]
    end = directory[kinds[kinds.index(wanted) + 1]]
    with (root / "RESOURCE.000").open("rb") as archive:
        for number, offset in struct.iter_unpack("<HI", index[start:end]):
            archive.seek(offset)
            kind, stored_number, packed, size, method = struct.unpack("<BHIIH", archive.read(13))
            if (kind & 127, stored_number) != (wanted, number) or method not in (0, 32):
                raise ValueError(f"Unexpected resource header for {wanted}:{number}")
            data = archive.read(packed)
            if len(data) != packed:
                raise ValueError(f"Truncated resource {wanted}:{number}")
            yield number, unpack_lzs(data, size) if method == 32 else data


def messages(number, data):
    version, _, count = struct.unpack_from("<IIH", data)
    records_end = 10 + count * 11
    if version // 1000 not in (4, 5) or records_end > len(data):
        raise ValueError(f"Unexpected message layout in module {number}: {version}")
    for index in range(count):
        position = 10 + index * 11
        noun, verb, condition, sequence, talker, offset = struct.unpack_from("<BBBBBH", data, position)
        if not records_end <= offset < len(data):
            raise ValueError(f"Invalid string offset in module {number}, row {index}")
        end = data.index(0, offset)
        key = f"{number}:{noun}:{verb}:{condition}:{sequence}:{index}"
        yield key, talker, data[offset:end].decode("cp1252", errors="surrogateescape"), position


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path)
    parser.add_argument("csv", type=Path)
    args = parser.parse_args()
    with args.csv.open("w", encoding="utf-8", errors="backslashreplace", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(("key", "english", "hebrew", "talker"))
        for module, data in resources(args.game, 15):
            for key, talker, english, _ in messages(module, data):
                writer.writerow((key, english, "", talker))


if __name__ == "__main__":
    main()
