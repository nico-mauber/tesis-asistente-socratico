from typing import TypedDict
from langchain_core.messages import BaseMessage


class SocraticState(TypedDict):
    messages: list[BaseMessage]
    topic_order: int
    topic_name: str
    covered_topics: list[str]      # nombres de temas con order <= actual (para calibrar ejercicios)
    retrieved_chunks: list[dict]
    understanding_score: int       # 0..3
    turn_count: int
    intent: str                    # orientation|out_of_scope|concept|problem|exercise_request|smalltalk
    stuck: bool                    # el alumno se traba repetidamente o muestra frustración
    wants_answer: bool             # pide explícitamente la respuesta directa
