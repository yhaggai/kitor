import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import install


class RemovalTest(unittest.TestCase):
    def test_retry_after_partial_cleanup(self):
        with tempfile.TemporaryDirectory() as directory:
            game = Path(directory)
            data = game / "Four Last Things_Data"
            dll = data / "Managed/Assembly-CSharp.dll"
            dll.parent.mkdir(parents=True)
            dll.write_bytes(b"patched")
            backup = dll.with_suffix(".four-original")
            backup.write_bytes(b"stock")
            (data / "FourArt").mkdir()
            files = ["FourArt/first.png", "FourArt/second.png"]
            manifest = {
                "stock": install.sha(b"stock"),
                "patched": install.sha(b"patched"),
                "files": {name: install.sha(b"art") for name in files},
            }
            with zipfile.ZipFile(game / "payload.zip", "w") as archive:
                archive.writestr("manifest.json", json.dumps(manifest))
                for name in files:
                    archive.writestr(name, b"art")
                    (data / name).write_bytes(b"art")

            unlink = Path.unlink

            def interrupt(path, **kwargs):
                if path.name == "second.png":
                    raise PermissionError
                unlink(path, **kwargs)

            with patch.object(install, "__file__", str(game / "install.py")):
                with patch.object(Path, "unlink", interrupt):
                    with self.assertRaises(PermissionError):
                        install.apply(game, remove=True)
                self.assertEqual(dll.read_bytes(), b"stock")
                self.assertTrue(backup.exists())
                self.assertFalse((data / files[0]).exists())
                install.apply(game, remove=True)
                self.assertFalse(backup.exists())
                self.assertFalse((data / "FourArt").exists())
