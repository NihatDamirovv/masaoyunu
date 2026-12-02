from pathlib import Path
from tempfile import TemporaryDirectory

from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
fonts = root / "node_modules" / "@fontsource" / "poppins" / "files"
target = root / "assets" / "fonts"
target.mkdir(exist_ok=True)

with TemporaryDirectory() as temp:
    for weight, name in [(400, "regular"), (600, "semibold"), (700, "bold")]:
        inputs = []
        for family in ["latin", "latin-ext"]:
            font = TTFont(fonts / f"poppins-{family}-{weight}-normal.woff2")
            font.flavor = None
            dest = str(Path(temp) / f"{family}.ttf")
            font.save(dest)
            inputs.append(dest)
        Merger().merge(inputs).save(target / f"poppins-{name}.ttf")

image = Image.open(root / "assets" / "mascot.png").convert("RGBA")
image = image.crop(image.getbbox())

def icon(size):
    base = Image.new("RGBA", (size, size), "#15291f")
    mascot = ImageOps.contain(image, (int(size * .88), int(size * .88)), Image.Resampling.LANCZOS)
    base.alpha_composite(mascot, ((size - mascot.width) // 2, (size - mascot.height) // 2))
    return base.convert("RGB")

for output in (root / "android" / "app" / "src" / "main" / "res").glob("mipmap-*/ic_launcher.png"):
    icon(Image.open(output).width).save(output)
for output in (root / "ios" / "Runner" / "Assets.xcassets" / "AppIcon.appiconset").glob("*.png"):
    icon(Image.open(output).width).save(output)
