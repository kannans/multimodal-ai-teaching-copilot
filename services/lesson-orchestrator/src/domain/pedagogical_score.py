from pydantic import BaseModel


class PedagogicalScore(BaseModel):
    scores: dict[str, int]
