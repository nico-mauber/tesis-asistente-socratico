from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import Topic

router = APIRouter()


class TopicResponse(BaseModel):
    id: int
    name: str
    description: str
    topic_order: int


@router.get("", response_model=list[TopicResponse])
def list_topics(db: Session = Depends(get_db)):
    topics = db.query(Topic).filter(Topic.is_active == True).order_by(Topic.topic_order).all()
    return [
        TopicResponse(
            id=t.id,
            name=t.name,
            description=t.description,
            topic_order=t.topic_order,
        )
        for t in topics
    ]
