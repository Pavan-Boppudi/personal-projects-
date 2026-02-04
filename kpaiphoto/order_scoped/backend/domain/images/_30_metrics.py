"""Lightweight image metrics for deterministic signals."""

from __future__ import annotations

import math
from io import BytesIO

from PIL import Image, ImageChops, ImageFilter, ImageStat


_MAX_METRIC_SIDE = 512
_EDGE_THRESHOLD = 20

_JPEG_LUMA_Q50 = [
    16, 11, 10, 16, 24, 40, 51, 61,
    12, 12, 14, 19, 26, 58, 60, 55,
    14, 13, 16, 24, 40, 57, 69, 56,
    14, 17, 22, 29, 51, 87, 80, 62,
    18, 22, 37, 56, 68, 109, 103, 77,
    24, 35, 55, 64, 81, 104, 113, 92,
    49, 64, 78, 87, 103, 121, 120, 101,
    72, 92, 95, 98, 112, 100, 103, 99,
]


class MetricsResult:
    def __init__(
        self,
        *,
        mean_rgb: list[float] | None,
        std_rgb: list[float] | None,
        brightness: float | None,
        contrast: float | None,
        sharpness: float | None,
        edge_density: float | None,
        color_entropy: list[float] | None,
        ela_mean: float | None,
        ela_max: float | None,
        noise_residual_mean: float | None,
        noise_residual_std: float | None,
        noise_residual_p95: float | None,
        resample_periodicity: float | None,
        cfa_residual_corr: float | None,
        block_var_ratio: float | None,
        block_var_std: float | None,
        jpeg_quality_estimate: int | None,
        jpeg_blockiness: float | None,
        jpeg_qtable_ratio_mean: float | None,
        jpeg_qtable_ratio_std: float | None,
    ) -> None:
        self.mean_rgb = mean_rgb
        self.std_rgb = std_rgb
        self.brightness = brightness
        self.contrast = contrast
        self.sharpness = sharpness
        self.edge_density = edge_density
        self.color_entropy = color_entropy
        self.ela_mean = ela_mean
        self.ela_max = ela_max
        self.noise_residual_mean = noise_residual_mean
        self.noise_residual_std = noise_residual_std
        self.noise_residual_p95 = noise_residual_p95
        self.resample_periodicity = resample_periodicity
        self.cfa_residual_corr = cfa_residual_corr
        self.block_var_ratio = block_var_ratio
        self.block_var_std = block_var_std
        self.jpeg_quality_estimate = jpeg_quality_estimate
        self.jpeg_blockiness = jpeg_blockiness
        self.jpeg_qtable_ratio_mean = jpeg_qtable_ratio_mean
        self.jpeg_qtable_ratio_std = jpeg_qtable_ratio_std


def compute_metrics(*, image: Image.Image) -> MetricsResult:
    img_rgb = _prepare_rgb(image)
    if img_rgb is None:
        return MetricsResult(
            mean_rgb=None,
            std_rgb=None,
            brightness=None,
            contrast=None,
            sharpness=None,
            edge_density=None,
            color_entropy=None,
            ela_mean=None,
            ela_max=None,
            noise_residual_mean=None,
            noise_residual_std=None,
            noise_residual_p95=None,
            resample_periodicity=None,
            cfa_residual_corr=None,
            block_var_ratio=None,
            block_var_std=None,
            jpeg_quality_estimate=_estimate_jpeg_quality(image),
            jpeg_blockiness=None,
            jpeg_qtable_ratio_mean=_quant_table_ratio_mean(image),
            jpeg_qtable_ratio_std=_quant_table_ratio_std(image),
        )

    stat = ImageStat.Stat(img_rgb)
    mean_rgb = [float(v) for v in stat.mean]
    std_rgb = [float(v) for v in stat.stddev]

    gray = img_rgb.convert("L")
    gray_stat = ImageStat.Stat(gray)
    brightness = float(gray_stat.mean[0]) if gray_stat.mean else None
    contrast = float(gray_stat.stddev[0]) if gray_stat.stddev else None

    sharpness = _variance_of_laplacian(gray)
    edge_density = _edge_density(gray)
    color_entropy = _entropy_per_channel(img_rgb)
    jpeg_blockiness = _blockiness_metric(gray)
    ela_mean, ela_max = _ela_metrics(img_rgb)
    noise_residual_mean, noise_residual_std, noise_residual_p95 = _noise_residual_metrics(gray)
    resample_periodicity = _resample_periodicity(gray)
    cfa_residual_corr = _cfa_residual_correlation(img_rgb)
    block_var_ratio, block_var_std = _block_variance_metrics(gray)

    return MetricsResult(
        mean_rgb=mean_rgb,
        std_rgb=std_rgb,
        brightness=brightness,
        contrast=contrast,
        sharpness=sharpness,
        edge_density=edge_density,
        color_entropy=color_entropy,
        ela_mean=ela_mean,
        ela_max=ela_max,
        noise_residual_mean=noise_residual_mean,
        noise_residual_std=noise_residual_std,
        noise_residual_p95=noise_residual_p95,
        resample_periodicity=resample_periodicity,
        cfa_residual_corr=cfa_residual_corr,
        block_var_ratio=block_var_ratio,
        block_var_std=block_var_std,
        jpeg_quality_estimate=_estimate_jpeg_quality(image),
        jpeg_blockiness=jpeg_blockiness,
        jpeg_qtable_ratio_mean=_quant_table_ratio_mean(image),
        jpeg_qtable_ratio_std=_quant_table_ratio_std(image),
    )


def _prepare_rgb(image: Image.Image) -> Image.Image | None:
    try:
        img = image.copy()
    except Exception:  # noqa: BLE001
        return None
    try:
        if img.mode in {"RGBA", "LA"} or "transparency" in (img.info or {}):
            img = _composite_on_white(img)
        elif img.mode != "RGB":
            img = img.convert("RGB")
        if max(img.size) > _MAX_METRIC_SIDE:
            img.thumbnail((_MAX_METRIC_SIDE, _MAX_METRIC_SIDE), Image.BILINEAR)
        return img
    except Exception:  # noqa: BLE001
        return None


def _composite_on_white(image: Image.Image) -> Image.Image:
    rgba = image.convert("RGBA")
    white = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
    comp = Image.alpha_composite(white, rgba)
    return comp.convert("RGB")


def _variance_of_laplacian(gray: Image.Image) -> float | None:
    try:
        kernel = ImageFilter.Kernel(
            (3, 3),
            [0, 1, 0, 1, -4, 1, 0, 1, 0],
            scale=1,
            offset=0,
        )
        lap = gray.filter(kernel)
        stat = ImageStat.Stat(lap)
        return float(stat.var[0]) if stat.var else None
    except Exception:  # noqa: BLE001
        return None


def _edge_density(gray: Image.Image) -> float | None:
    try:
        edges = gray.filter(ImageFilter.FIND_EDGES)
        data = edges.getdata()
        if not data:
            return None
        total = len(data)
        count = 0
        for value in data:
            if value >= _EDGE_THRESHOLD:
                count += 1
        return float(count / max(total, 1))
    except Exception:  # noqa: BLE001
        return None


def _entropy_per_channel(image: Image.Image) -> list[float] | None:
    try:
        hist = image.histogram()
        if not hist or len(hist) < 256 * 3:
            return None
        total = image.size[0] * image.size[1]
        if total <= 0:
            return None
        entropies = []
        for c in range(3):
            channel_hist = hist[c * 256 : (c + 1) * 256]
            entropies.append(_entropy_from_hist(channel_hist, total))
        return entropies
    except Exception:  # noqa: BLE001
        return None


def _entropy_from_hist(hist: list[int], total: int) -> float:
    entropy = 0.0
    for count in hist:
        if count <= 0:
            continue
        p = count / total
        entropy -= p * math.log2(p)
    return float(entropy)


def _estimate_jpeg_quality(image: Image.Image) -> int | None:
    if (image.format or "").upper() != "JPEG":
        return None
    qtables = getattr(image, "quantization", None)
    if not qtables:
        return None
    table = qtables.get(0) or next(iter(qtables.values()), None)
    if not table or len(table) < 64:
        return None
    ratios = []
    for idx, base in enumerate(_JPEG_LUMA_Q50):
        qval = table[idx]
        if base <= 0:
            continue
        ratios.append(qval / base)
    if not ratios:
        return None
    avg_ratio = sum(ratios) / len(ratios)
    scale = avg_ratio * 100.0
    if scale <= 0:
        return None
    if scale >= 100:
        quality = int(round(5000 / scale))
    else:
        quality = int(round((200 - scale) / 2))
    return int(max(1, min(100, quality)))


def _quant_table_ratios(image: Image.Image) -> list[float]:
    if (image.format or "").upper() != "JPEG":
        return []
    qtables = getattr(image, "quantization", None)
    if not qtables:
        return []
    table = qtables.get(0) or next(iter(qtables.values()), None)
    if not table or len(table) < 64:
        return []
    ratios = []
    for idx, base in enumerate(_JPEG_LUMA_Q50):
        qval = table[idx]
        if base <= 0:
            continue
        ratios.append(qval / base)
    return ratios


def _quant_table_ratio_mean(image: Image.Image) -> float | None:
    ratios = _quant_table_ratios(image)
    if not ratios:
        return None
    return float(sum(ratios) / len(ratios))


def _quant_table_ratio_std(image: Image.Image) -> float | None:
    ratios = _quant_table_ratios(image)
    if not ratios:
        return None
    mean = sum(ratios) / len(ratios)
    var = sum((r - mean) ** 2 for r in ratios) / len(ratios)
    return float(math.sqrt(var))


def _blockiness_metric(gray: Image.Image) -> float | None:
    try:
        width, height = gray.size
    except Exception:  # noqa: BLE001
        return None
    if width < 16 or height < 16:
        return None
    try:
        pix = gray.load()
    except Exception:  # noqa: BLE001
        return None

    v_boundary_sum = 0.0
    v_boundary_count = 0
    v_inner_sum = 0.0
    v_inner_count = 0
    for y in range(height):
        prev = pix[0, y]
        for x in range(1, width):
            val = pix[x, y]
            diff = abs(val - prev)
            if x % 8 == 0:
                v_boundary_sum += diff
                v_boundary_count += 1
            else:
                v_inner_sum += diff
                v_inner_count += 1
            prev = val

    h_boundary_sum = 0.0
    h_boundary_count = 0
    h_inner_sum = 0.0
    h_inner_count = 0
    for x in range(width):
        prev = pix[x, 0]
        for y in range(1, height):
            val = pix[x, y]
            diff = abs(val - prev)
            if y % 8 == 0:
                h_boundary_sum += diff
                h_boundary_count += 1
            else:
                h_inner_sum += diff
                h_inner_count += 1
            prev = val

    if v_boundary_count == 0 or v_inner_count == 0 or h_boundary_count == 0 or h_inner_count == 0:
        return None

    boundary = ((v_boundary_sum / v_boundary_count) + (h_boundary_sum / h_boundary_count)) / 2.0
    inner = ((v_inner_sum / v_inner_count) + (h_inner_sum / h_inner_count)) / 2.0
    score = (boundary - inner) / 255.0
    if score < 0:
        score = 0.0
    return float(score)


def _ela_metrics(image: Image.Image) -> tuple[float | None, float | None]:
    try:
        buffer = BytesIO()
        image.save(buffer, format="JPEG", quality=90, subsampling=2)
        buffer.seek(0)
        recompressed = Image.open(buffer).convert("RGB")
        diff = ImageChops.difference(image, recompressed).convert("L")
        stat = ImageStat.Stat(diff)
        mean = float(stat.mean[0]) if stat.mean else None
        extrema = diff.getextrema()
        max_val = float(extrema[1]) if extrema else None
        return mean, max_val
    except Exception:  # noqa: BLE001
        return None, None


def _noise_residual_metrics(gray: Image.Image) -> tuple[float | None, float | None, float | None]:
    try:
        base = gray.filter(ImageFilter.MedianFilter(size=3))
        residual = ImageChops.difference(gray, base)
        stat = ImageStat.Stat(residual)
        mean = float(stat.mean[0]) if stat.mean else None
        std = float(stat.stddev[0]) if stat.stddev else None
        p95 = _percentile_from_hist(residual.histogram(), 0.95)
        return mean, std, p95
    except Exception:  # noqa: BLE001
        return None, None, None


def _percentile_from_hist(hist: list[int], pct: float) -> float | None:
    if not hist or pct <= 0.0:
        return None
    total = sum(hist)
    if total <= 0:
        return None
    target = total * pct
    running = 0
    for idx, count in enumerate(hist):
        running += count
        if running >= target:
            return float(idx)
    return float(len(hist) - 1)


def _resample_periodicity(gray: Image.Image) -> float | None:
    try:
        edges = gray.filter(ImageFilter.FIND_EDGES)
        width, height = edges.size
        if width < 32 or height < 32:
            return None
        data = list(edges.getdata())
        row_means = []
        for y in range(height):
            start = y * width
            row_means.append(sum(data[start : start + width]) / width)
        col_means = []
        for x in range(width):
            total = 0
            for y in range(height):
                total += data[y * width + x]
            col_means.append(total / height)
        row_score = _periodicity_score(row_means)
        col_score = _periodicity_score(col_means)
        if row_score is None and col_score is None:
            return None
        return float(max(row_score or 0.0, col_score or 0.0))
    except Exception:  # noqa: BLE001
        return None


def _periodicity_score(values: list[float]) -> float | None:
    n = len(values)
    if n < 32:
        return None
    mean = sum(values) / n
    var = sum((v - mean) ** 2 for v in values) / n
    if var <= 1e-6:
        return 0.0
    best = 0.0
    max_lag = min(16, n // 2)
    for lag in range(2, max_lag + 1):
        cov = sum((values[i] - mean) * (values[i + lag] - mean) for i in range(n - lag))
        cov /= max(1, n - lag)
        corr = cov / var
        if corr > best:
            best = corr
    return float(best)


def _cfa_residual_correlation(image: Image.Image) -> float | None:
    try:
        img = image.copy()
        if max(img.size) > 128:
            img.thumbnail((128, 128), Image.BILINEAR)
        blur = img.filter(ImageFilter.GaussianBlur(radius=1))
        data = list(img.getdata())
        blur_data = list(blur.getdata())
        if not data or len(data) != len(blur_data):
            return None
        res_r = []
        res_g = []
        res_b = []
        for (r, g, b), (rb, gb, bb) in zip(data, blur_data):
            res_r.append(float(r - rb))
            res_g.append(float(g - gb))
            res_b.append(float(b - bb))
        corr_rg = _corr(res_r, res_g)
        corr_gb = _corr(res_g, res_b)
        if corr_rg is None or corr_gb is None:
            return None
        return float((corr_rg + corr_gb) / 2.0)
    except Exception:  # noqa: BLE001
        return None


def _corr(x: list[float], y: list[float]) -> float | None:
    if not x or not y or len(x) != len(y):
        return None
    n = len(x)
    mean_x = sum(x) / n
    mean_y = sum(y) / n
    var_x = sum((v - mean_x) ** 2 for v in x)
    var_y = sum((v - mean_y) ** 2 for v in y)
    if var_x <= 1e-6 or var_y <= 1e-6:
        return None
    cov = sum((x[i] - mean_x) * (y[i] - mean_y) for i in range(n))
    return float(cov / math.sqrt(var_x * var_y))


def _block_variance_metrics(gray: Image.Image) -> tuple[float | None, float | None]:
    try:
        width, height = gray.size
        if width < 32 or height < 32:
            return None, None
        block = 8 if min(width, height) >= 64 else 4
        data = list(gray.getdata())
        vars_list = []
        for y in range(0, height, block):
            for x in range(0, width, block):
                vals = []
                for yy in range(y, min(y + block, height)):
                    row_start = yy * width
                    vals.extend(data[row_start + x : row_start + min(x + block, width)])
                if not vals:
                    continue
                n = len(vals)
                mean = sum(vals) / n
                var = sum((v - mean) ** 2 for v in vals) / n
                vars_list.append(var)
        if not vars_list:
            return None, None
        vars_list.sort()
        p50 = vars_list[len(vars_list) // 2]
        p95 = vars_list[int(round(0.95 * (len(vars_list) - 1)))]
        ratio = p95 / max(p50, 1e-3)
        mean = sum(vars_list) / len(vars_list)
        std = math.sqrt(sum((v - mean) ** 2 for v in vars_list) / len(vars_list))
        return float(ratio), float(std)
    except Exception:  # noqa: BLE001
        return None, None
