"""Run the isolated developer store on loopback with its own database."""

import os
import runpy
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory(prefix="orbita-supply-") as directory:
    os.environ.update(
        STORE_DB=str(Path(directory) / "loja.sqlite3"),
        STORE_BIND="127.0.0.1",
        STORE_PORT="4179",
        STORE_ORIGIN="http://127.0.0.1:4178,http://localhost:4178",
    )
    runpy.run_path(str(Path(__file__).with_name("server.py")), run_name="__main__")
