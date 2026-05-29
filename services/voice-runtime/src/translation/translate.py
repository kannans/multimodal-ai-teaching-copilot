def translate(text: str, source: str, target: str) -> str:
    if source == target:
        return text
    return f'[{source}->{target}] {text}'
