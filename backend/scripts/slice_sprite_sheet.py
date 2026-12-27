import argparse
import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "catalog.json"
OUTPUT_DIR = ROOT / "public" / "images"


def parse_grid_box(value, width, height):
    if value is None:
        return (0, 0, width, height)
    try:
        bounds = tuple(int(part) for part in value.split(","))
    except ValueError as error:
        raise argparse.ArgumentTypeError("Grid box must be x0,y0,x1,y1.") from error
    if len(bounds) != 4:
        raise argparse.ArgumentTypeError("Grid box must be x0,y0,x1,y1.")
    x0, y0, x1, y1 = bounds
    if x0 < 0 or y0 < 0 or x1 > width or y1 > height or x0 >= x1 or y0 >= y1:
        raise argparse.ArgumentTypeError("Grid box must be a non-empty region inside the image.")
    return bounds


def centered_square(cell):
    width, height = cell.size
    side = min(width, height)
    left = (width - side) // 2
    top = (height - side) // 2
    return cell.crop((left, top, left + side, top + side))


def main():
    parser = argparse.ArgumentParser(description="Slice the 6x5 PickRush product sheet into square PNGs.")
    parser.add_argument("sprite", nargs="?", type=Path, default=ROOT / "data" / "sprite-sheet.png")
    parser.add_argument(
        "--grid-box",
        help="Optional content bounds x0,y0,x1,y1 when the image has a frame around the 6x5 grid.",
    )
    args = parser.parse_args()

    with Image.open(args.sprite) as source:
        image = source.convert("RGBA")
    x0, y0, x1, y1 = parse_grid_box(args.grid_box, image.width, image.height)
    grid_width = x1 - x0
    grid_height = y1 - y0
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    manifest = []
    positions = {"pickle": {}, "podi": {}}
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    for product in catalog:
        grid_index = product["gridIndex"] - 1
        row, column = divmod(grid_index, 6)
        cell_left = x0 + (column * grid_width) // 6
        cell_right = x0 + ((column + 1) * grid_width) // 6
        cell_top = y0 + (row * grid_height) // 5
        cell_bottom = y0 + ((row + 1) * grid_height) // 5
        square = centered_square(image.crop((cell_left, cell_top, cell_right, cell_bottom)))

        filename = f'{product["category"]}-{product["categoryId"]:02d}.png'
        output_path = OUTPUT_DIR / filename
        square.save(output_path, format="PNG")
        manifest.append({
            "category": "Pickles" if product["category"] == "pickle" else "Podis",
            "id": product["categoryId"],
            "gridIndex": product["gridIndex"],
            "englishName": product["englishName"],
            "teluguName": product["teluguName"],
            "filePath": f"public/images/{filename}",
        })
        positions[product["category"]][str(product["categoryId"])] = (
            f"-{cell_left}px -{cell_top}px"
        )

    (OUTPUT_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(positions, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
