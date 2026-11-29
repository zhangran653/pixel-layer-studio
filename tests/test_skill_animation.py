"""Render and decode real animations using only the published Skill ZIP in a fresh project."""
import hashlib
import json
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def main():
    with tempfile.TemporaryDirectory() as tmp:
        install = Path(tmp) / "install"
        project = Path(tmp) / "empty-project"
        project.mkdir()
        with ZipFile(ROOT / "skills/pixel-layer-studio.zip") as package:
            package.extractall(install)
        cli = install / "pixel-layer-studio/scripts/presets.cjs"

        def run(*args):
            return json.loads(subprocess.check_output(["node", str(cli), *args], cwd=project))

        actor = "look_court_club"
        found = run("list", "actions", "tennis", "--actor", actor, "--lang", "en")
        assert {v["id"] for v in found} >= {"tennis-forehand", "tennis-volley"}
        gear = run("inspect", "actions", "tennis-forehand")["resources"]["items"]
        assert {"tennis-racket", "tennis-ball"} <= set(gear)
        result = run("animate", "--actor", actor, "--actions", "tennis-forehand,tennis-volley",
                     "--seconds", "1", "--fps", "6", "--size", "96x96", "--out", "rally.gif")
        with Image.open(result["animation"]) as gif:
            assert gif.format == "GIF" and gif.n_frames == result["frames"] == 6
            assert gif.size == (96, 96) and gif.info.get("loop") == 0
            poses = set()
            duration = 0
            for i in range(gif.n_frames):
                gif.seek(i)
                poses.add(hashlib.sha256(gif.convert("RGB").tobytes()).digest())
                duration += gif.info["duration"]
            assert len(poses) >= 4 and duration == 1000
        cast = json.loads(Path(result["cast"]).read_text())
        assert cast["format"] == "pine-cast"
        assert [s["action"] for s in cast["score"]["steps"]] == ["tennis-forehand", "tennis-volley"]
        assert run("check", result["cast"])["steps"] == 2

        duet = run("compose", "--actor", "look_workshop_baby", "--actions", "cradle", "--scene", "garden")
        mother, baby = duet["score"]["steps"][0]["actors"]
        assert mother != baby == "look_workshop_baby" and duet["score"]["scene"]
        (project / "family.json").write_text(json.dumps(duet))
        scene = run("animate", "family.json", "--seconds", "0.8", "--fps", "5", "--size", "96x88",
                    "--inside", "--once", "--out", "family.gif")
        with Image.open(scene["animation"]) as gif:
            assert gif.size == (96, 88) and gif.n_frames == 4 and "loop" not in gif.info
        assert json.loads(Path(scene["cast"]).read_text())["score"]["steps"][0]["actors"] == [mother, baby]
        print("Standalone Skill: two tennis strokes and their equipment, replayable cast, parent/baby scene, GIF frames and timing verified.")


if __name__ == "__main__":
    main()
