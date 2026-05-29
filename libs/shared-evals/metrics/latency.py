def percentile_latency(samples_ms: list[float], percentile: float) -> float:
    if not samples_ms:
        return 0.0
    sorted_samples = sorted(samples_ms)
    index = int((len(sorted_samples) - 1) * percentile)
    return sorted_samples[index]
