import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.language.detect import detect_language  # noqa: E402
from src.session_state.store import append_turn, get_turns  # noqa: E402
from src.stt.engine import transcribe  # noqa: E402


def test_transcribe_normalizes_whitespace():
    assert transcribe("  hello world  ") == "hello world"


def test_detect_language_ascii_is_english():
    assert detect_language("compare fractions") == "en"


def test_detect_language_non_ascii_is_unknown():
    assert detect_language("préparation leçon") == "unknown"


def test_session_store_accumulates_turns():
    session_id = "test-session-xyz"
    append_turn(session_id, "first turn")
    append_turn(session_id, "second turn")
    turns = get_turns(session_id)
    assert turns[-2:] == ["first turn", "second turn"]
