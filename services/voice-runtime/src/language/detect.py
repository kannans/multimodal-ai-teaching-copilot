def detect_language(text: str) -> str:
    return 'en' if text.isascii() else 'unknown'
