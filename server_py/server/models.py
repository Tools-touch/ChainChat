# models.py
import datetime as dt
from typing import List, Optional

from sqlalchemy import String, Text, Integer, Boolean, DateTime, ForeignKey, BigInteger, Enum, Index
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def now_utc() -> dt.datetime:
    return dt.datetime.utcnow()


class Base(DeclarativeBase):
    pass


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(BigInteger(), "mysql"), primary_key=True, autoincrement=True)
    wallet_address: Mapped[str] = mapped_column(String(42), index=True)
    title: Mapped[str] = mapped_column(String(255))
    archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=False), default=now_utc)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=False), default=now_utc, onupdate=now_utc)
    last_message_preview: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    messages: Mapped[List["Message"]] = relationship("Message", back_populates="topic", cascade="all, delete-orphan", lazy="selectin")


Index("idx_topics_updated", Topic.updated_at)


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(BigInteger(), "mysql"), primary_key=True, autoincrement=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(Enum("user", "assistant", "system", name="role_enum"))
    content: Mapped[str] = mapped_column(Text)
    char_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=False), default=now_utc)

    topic: Mapped[Topic] = relationship("Topic", back_populates="messages")


def init_db(engine):
    Base.metadata.create_all(engine)
