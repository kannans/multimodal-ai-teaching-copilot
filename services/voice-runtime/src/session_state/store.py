_STATE: dict[str, list[str]] = {}


def append_turn(session_id: str, text: str) -> None:
    _STATE.setdefault(session_id, []).append(text)


def get_turns(session_id: str) -> list[str]:
    return _STATE.get(session_id, [])
