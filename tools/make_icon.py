# -*- coding: utf-8 -*-
"""
Generate minimalist calendar icon with "BK" text as PNG (256x256) and multi-size ICO.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


ASSETS_DIR = Path(__file__).resolve().parent.parent / "assets"
PNG_PATH = ASSETS_DIR / "bk-calendar.png"
ICO_PATH = ASSETS_DIR / "bk-calendar.ico"


def load_bold_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\calibrib.ttf",
        r"C:\Windows\Fonts\tahomabd.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def render_icon() -> Image.Image:
    # Draw on 512x512 canvas for crisp anti-aliased edges
    S = 512
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    card_left, card_top = 48, 72
    card_right, card_bottom = 464, 472
    radius = 60
    header_bottom = 192

    # Subtle drop shadow
    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow)
    s_draw.rounded_rectangle(
        [card_left + 4, card_top + 14, card_right - 4, card_bottom + 14],
        radius=radius,
        fill=(15, 23, 42, 40),
    )
    img = Image.alpha_composite(img, shadow)
    draw = ImageDraw.Draw(img)

    # White body card
    draw.rounded_rectangle(
        [card_left, card_top, card_right, card_bottom],
        radius=radius,
        fill="#FFFFFF",
    )

    # Blue BK header bar (draw onto mask clipped to card rounded rectangle)
    mask = Image.new("L", (S, S), 0)
    m_draw = ImageDraw.Draw(mask)
    m_draw.rounded_rectangle(
        [card_left, card_top, card_right, card_bottom],
        radius=radius,
        fill=255,
    )
    header_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    h_draw = ImageDraw.Draw(header_layer)
    h_draw.rectangle([card_left, card_top, card_right, header_bottom], fill="#0B4EA2")
    h_draw.line([(card_left, header_bottom - 2), (card_right, header_bottom - 2)], fill="#083A7A", width=4)
    clipped_header = Image.composite(header_layer, Image.new("RGBA", (S, S), (0, 0, 0, 0)), mask)
    img = Image.alpha_composite(img, clipped_header)
    draw = ImageDraw.Draw(img)

    # Card crisp border
    draw.rounded_rectangle(
        [card_left, card_top, card_right, card_bottom],
        radius=radius,
        outline="#CBD5E1",
        width=10,
    )

    # Two calendar binder rings at the top
    for cx in (166, 346):
        rw, rh = 44, 88
        rx0, ry0 = cx - rw // 2, 28
        rx1, ry1 = cx + rw // 2, 28 + rh
        draw.rounded_rectangle(
            [rx0, ry0, rx1, ry1],
            radius=22,
            fill="#FFFFFF",
            outline="#083A7A",
            width=10,
        )

    # Centered "BK" text in white area
    font = load_bold_font(204)
    text = "BK"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    body_cx = (card_left + card_right) / 2
    body_cy = (header_bottom + card_bottom) / 2
    tx = body_cx - tw / 2 - bbox[0]
    ty = body_cy - th / 2 - bbox[1]
    draw.text((tx, ty), text, font=font, fill="#0B4EA2")

    return img.resize((256, 256), Image.Resampling.LANCZOS)


def main():
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    icon_256 = render_icon()
    icon_256.save(PNG_PATH, format="PNG")
    icon_256.save(
        ICO_PATH,
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated PNG: {PNG_PATH} ({PNG_PATH.stat().st_size} bytes)")
    print(f"Generated ICO: {ICO_PATH} ({ICO_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
