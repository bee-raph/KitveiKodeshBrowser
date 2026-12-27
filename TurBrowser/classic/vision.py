from pathlib import Path

import cv2 as cv
import numpy as np

root = Path(".cache/daf")


def image(n):
    a = cv.imread(str(root / f"p-{n:03}.pgm"), 0)
    return (a < 155).astype("uint8")


def letters(a):
    count, lab, stats, _ = cv.connectedComponentsWithStats(a)
    idx = np.where(
        (stats[:, 3] > 7)
        & (stats[:, 3] < 47)
        & (stats[:, 2] > 2)
        & (stats[:, 2] < 44)
        & (stats[:, 4] >= 25)
    )[0]
    shapes = []
    for j in idx:
        x, y, w, h, _ = stats[j]
        shapes.append(
            cv.resize(
                (lab[y : y + h, x : x + w] == j).astype("float32"),
                (16, 20),
                interpolation=cv.INTER_AREA,
            )
        )
    return stats[idx], np.array(shapes)
