from langgraph.graph import StateGraph, END

from app.agent.state import SocraticState
from app.agent.nodes import (
    node_retrieve,
    node_classify,
    node_respond_socratic,
    node_answer_oriented,
    node_propose_exercise,
    node_give_hint,
    node_reveal_answer,
    node_smalltalk,
    should_route,
)


def build_graph():
    graph = StateGraph(SocraticState)

    graph.add_node("retrieve", node_retrieve)
    graph.add_node("classify", node_classify)
    graph.add_node("respond_socratic", node_respond_socratic)
    graph.add_node("answer_oriented", node_answer_oriented)
    graph.add_node("propose_exercise", node_propose_exercise)
    graph.add_node("give_hint", node_give_hint)
    graph.add_node("reveal_answer", node_reveal_answer)
    graph.add_node("smalltalk", node_smalltalk)

    graph.set_entry_point("retrieve")
    graph.add_edge("retrieve", "classify")
    graph.add_conditional_edges(
        "classify",
        should_route,
        {
            "oriented": "answer_oriented",
            "exercise": "propose_exercise",
            "smalltalk": "smalltalk",
            "reveal": "reveal_answer",
            "hint": "give_hint",
            "socratic": "respond_socratic",
        },
    )
    for terminal in (
        "respond_socratic", "answer_oriented", "propose_exercise",
        "give_hint", "reveal_answer", "smalltalk",
    ):
        graph.add_edge(terminal, END)

    return graph.compile()


# Instancia compilada — se importa desde la API
socratic_graph = build_graph()
