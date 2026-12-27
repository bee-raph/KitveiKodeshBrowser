import cv2 as cv
import numpy as np
from vision import image, letters, root


def feats(a):
    s, x = letters(a)
    return s, np.concatenate(
        (x.reshape(len(s), 320), s[:, 2:4].astype("float32") * 0.35), axis=1
    )


if __name__ == "__main__":
    from sklearn.cluster import MiniBatchKMeans

    data = np.concatenate([feats(image(i))[1] for i in range(75, 110, 2)])
    model = MiniBatchKMeans(256, n_init=1, random_state=3, batch_size=4096).fit(data)
    centers = model.cluster_centers_
    np.save(root / "clusters", centers)
    b = np.full((16 * 68, 16 * 55), 255, np.uint8)
    for j, c in enumerate(centers):
        y, x = 68 * (j // 16), 55 * (j % 16)
        w, h = np.clip((c[-2:] * 4).astype(int), 6, 46)
        b[y : y + h, x : x + w] = cv.resize(
            (255 - 255 * c[:-2].reshape(20, 16)).astype("uint8"), (w, h)
        )
        cv.putText(b, str(j), (x, y + 61), cv.FONT_HERSHEY_SIMPLEX, 0.5, 0)
    cv.imwrite(str(root / "glyphs.png"), b)
