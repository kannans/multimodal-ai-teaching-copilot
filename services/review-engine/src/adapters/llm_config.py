import os


def llm_provider() -> str:
    return os.environ.get("LLM_PROVIDER", "local").lower()


def llm_endpoint() -> str:
    return os.environ.get("LLM_ENDPOINT", "http://localhost:11434/v1").rstrip("/")


def llm_model() -> str:
    return os.environ.get("LLM_MODEL", "llama3.2")


def llm_timeout_seconds() -> int:
    return int(os.environ.get("LLM_TIMEOUT_SECONDS", "60"))
