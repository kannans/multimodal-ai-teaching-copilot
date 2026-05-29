def extract_document_signals(reference_material_text: str) -> dict[str, str]:
    text = reference_material_text.strip()
    if not text:
        return {"summary": "", "keywords": ""}

    words = [word.strip('.,:;!?()[]{}').lower() for word in text.split() if word.strip()]
    frequency: dict[str, int] = {}
    for word in words:
        if len(word) < 4:
            continue
        frequency[word] = frequency.get(word, 0) + 1

    top_keywords = sorted(frequency.items(), key=lambda item: item[1], reverse=True)[:5]
    keywords = ", ".join([keyword for keyword, _ in top_keywords])

    summary = " ".join(text.split()[:40])
    if len(text.split()) > 40:
        summary += " ..."

    return {"summary": summary, "keywords": keywords}
