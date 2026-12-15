"""Retain untouched compressed blocks in the pinned Steam UnityFS archive."""
from struct import pack, unpack_from, pack_into
import lz4.block


def rebuild(src, target, objects):
    changed = {}
    for obj in objects:
        if obj.data is not None:
            changed.setdefault(obj.assets_file.name, []).append(obj)
    assert sum(map(len, changed.values())) == 13
    with src.open("rb") as f, target.open("wb") as out:
        head = bytearray(f.read(64))
        total, size, raw_size, flags = unpack_from(">QIII", head, 30)
        assert flags == 0x243 and total == src.stat().st_size
        info = bytearray(lz4.block.decompress(f.read(size), raw_size))
        f.seek((-f.tell()) % 16, 1)
        count = unpack_from(">I", info, 16)[0]
        directory = info[20+10*count:]
        edits = []
        pos, shift = 4, 0
        for _ in range(unpack_from(">I", directory)[0]):
            offset, length = unpack_from(">QQ", directory, pos)
            end = directory.index(0, pos+20)
            name = directory[pos+20:end].decode()
            extra = bytearray()
            for obj in changed.pop(name, []):
                header = obj.assets_file.header
                assert header.version == 22 and header.endian == "<"
                obj.reader.Position = 0
                meta = obj.reader.read(header.data_offset)
                key = pack("<qqIi", obj.path_id, obj.byte_start-header.data_offset,
                           obj.byte_size, obj.type_id)
                assert meta.count(key) == 1
                extra.extend(bytes(-(length+len(extra)) % 8))
                new = pack("<qI", length+len(extra)-header.data_offset, len(obj.data))
                edits.append((offset+meta.index(key)+8, 12, new))
                extra.extend(obj.data)
            if extra:
                extra.extend(bytes(-len(extra) % 16))
                edits.append((offset+24, 8, pack(">Q", length+len(extra))))
                edits.append((offset+length, 0, extra))
            pack_into(">QQ", directory, pos, offset+shift, length+len(extra))
            pos = end+1
            shift += len(extra)
        assert not changed
        edits.sort(reverse=True)
        blocks = []
        cursor = 0
        for i in range(count):
            raw, size, code = unpack_from(">IIH", info, 20+10*i)
            data = f.read(size)
            if edits and edits[-1][0] < cursor+raw:
                assert code in (0, 2, 3)
                buf = bytearray(lz4.block.decompress(data, raw) if code else data)
                changes = []
                while edits and edits[-1][0] < cursor+raw:
                    at, old, new = edits.pop()
                    assert cursor <= at and at+old <= cursor+raw
                    changes.append((at-cursor, old, new))
                for at, old, new in reversed(changes):
                    buf[at:at+old] = new
                for j in range(0, len(buf), 131072):
                    chunk = buf[j:j+131072]
                    blocks.append((len(chunk), 2, lz4.block.compress(chunk, store_size=False)))
            else:
                blocks.append((raw, code, data))
            cursor += raw
        assert not edits and f.tell() == total
        table = bytes(16)+pack(">I", len(blocks))+b"".join(
            pack(">IIH", raw, len(data), code) for raw, code, data in blocks)+directory
        packed = lz4.block.compress(table, mode="high_compression", store_size=False)
        start = 64+len(packed)+(-len(packed) % 16)
        pack_into(">QII", head, 30, start+sum(len(b[2]) for b in blocks), len(packed), len(table))
        out.write(head)
        out.write(packed)
        out.write(bytes(-len(packed) % 16))
        for _, _, data in blocks:
            out.write(data)
