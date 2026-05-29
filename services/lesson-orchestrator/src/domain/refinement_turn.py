from pydantic import BaseModel


class RefinementTurn(BaseModel):
    request_text: str
    created_at: str
