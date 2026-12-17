
from datetime import date, datetime
from decimal import Decimal
from enum import Enum as PyEnum

from sqlalchemy import (
    String,
    Integer,
    Text,
    Date,
    DateTime,
    TIMESTAMP,
    Numeric,
    Boolean,
    ForeignKey,
    Enum,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.connection import Base


# =========================
# Enums
# =========================

class SubscriptionStatus(str, PyEnum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    CANCELLED = "cancelled"


class BillStatus(str, PyEnum):
    PAID = "paid"
    UNPAID = "unpaid"
    OVERDUE = "overdue"


class ComplaintStatus(str, PyEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"


class TicketStatus(str, PyEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    CLOSED = "closed"


class OutageStatus(str, PyEnum):
    ACTIVE = "active"
    RESOLVED = "resolved"


# =========================
# Customers
# =========================

class Customer(Base):
    __tablename__ = "customers"

    customer_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone_number: Mapped[str] = mapped_column(
        String(20), nullable=False, unique=True
    )
    email: Mapped[str | None] = mapped_column(String(150))
    address: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP, server_default=text("CURRENT_TIMESTAMP")
    )

    credentials: Mapped["CustomerCredential | None"] = relationship(
        back_populates="customer", uselist=False
    )
    subscriptions: Mapped[list["Subscription"]] = relationship(
        back_populates="customer"
    )
    complaints: Mapped[list["Complaint"]] = relationship(
        back_populates="customer"
    )
    support_tickets: Mapped[list["SupportTicket"]] = relationship(
        back_populates="customer"
    )
    interactions: Mapped[list["AgentInteraction"]] = relationship(
        back_populates="customer"
    )


# =========================
# Customer Credentials
# =========================

class CustomerCredential(Base):
    __tablename__ = "customer_credentials"

    credential_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.customer_id"),
        nullable=False,
        unique=True
    )
    password_hash: Mapped[str] = mapped_column(
        String(255), nullable=False
    )
    created_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP, server_default=text("CURRENT_TIMESTAMP")
    )

    customer: Mapped["Customer"] = relationship(
        back_populates="credentials"
    )


# =========================
# Plans
# =========================

class Plan(Base):
    __tablename__ = "plans"

    plan_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    plan_name: Mapped[str] = mapped_column(String(100), nullable=False)
    data_limit_gb: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    call_minutes: Mapped[int | None] = mapped_column(Integer)
    sms_limit: Mapped[int | None] = mapped_column(Integer)
    monthly_price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    is_active: Mapped[bool | None] = mapped_column(
        Boolean, server_default=text("1")
    )

    subscriptions: Mapped[list["Subscription"]] = relationship(
        back_populates="plan"
    )


# =========================
# Subscriptions
# =========================

class Subscription(Base):
    __tablename__ = "subscriptions"

    subscription_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.customer_id"), nullable=False
    )
    plan_id: Mapped[int] = mapped_column(
        ForeignKey("plans.plan_id"), nullable=False
    )
    phone_number: Mapped[str] = mapped_column(
        String(20), nullable=False, unique=True
    )
    status: Mapped[SubscriptionStatus | None] = mapped_column(
        Enum(
            SubscriptionStatus,
            name="subscription_status",
            values_callable=lambda enum: [item.value for item in enum]
        ),
        server_default=text("'active'")
    )
    start_date: Mapped[date | None] = mapped_column(Date)

    customer: Mapped["Customer"] = relationship(
        back_populates="subscriptions"
    )
    plan: Mapped["Plan"] = relationship(
        back_populates="subscriptions"
    )
    usage_records: Mapped[list["UsageRecord"]] = relationship(
        back_populates="subscription"
    )
    bills: Mapped[list["Bill"]] = relationship(
        back_populates="subscription"
    )


# =========================
# Usage Records
# =========================

class UsageRecord(Base):
    __tablename__ = "usage_records"

    usage_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    subscription_id: Mapped[int] = mapped_column(
        ForeignKey("subscriptions.subscription_id"), nullable=False
    )
    data_used_gb: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 2), server_default=text("0.00")
    )
    calls_used_minutes: Mapped[int | None] = mapped_column(
        Integer, server_default=text("0")
    )
    sms_used: Mapped[int | None] = mapped_column(
        Integer, server_default=text("0")
    )
    usage_date: Mapped[date] = mapped_column(Date, nullable=False)

    subscription: Mapped["Subscription"] = relationship(
        back_populates="usage_records"
    )


# =========================
# Bills
# =========================

class Bill(Base):
    __tablename__ = "bills"

    bill_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    subscription_id: Mapped[int] = mapped_column(
        ForeignKey("subscriptions.subscription_id"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    issue_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[BillStatus | None] = mapped_column(
        Enum(
            BillStatus,
            name="bill_status",
            values_callable=lambda enum: [item.value for item in enum]
        ),
        server_default=text("'unpaid'")
    )

    subscription: Mapped["Subscription"] = relationship(
        back_populates="bills"
    )
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="bill"
    )


# =========================
# Payments
# =========================

class Payment(Base):
    __tablename__ = "payments"

    payment_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    bill_id: Mapped[int] = mapped_column(
        ForeignKey("bills.bill_id"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False
    )
    payment_date: Mapped[datetime | None] = mapped_column(
        DateTime, server_default=text("CURRENT_TIMESTAMP")
    )
    payment_method: Mapped[str | None] = mapped_column(String(50))

    bill: Mapped["Bill"] = relationship(
        back_populates="payments"
    )


# =========================
# Complaints
# =========================

class Complaint(Base):
    __tablename__ = "complaints"

    complaint_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.customer_id"), nullable=False
    )
    subject: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[ComplaintStatus | None] = mapped_column(
        Enum(
            ComplaintStatus,
            name="complaint_status",
            values_callable=lambda enum: [item.value for item in enum]
        ),
        server_default=text("'open'")
    )
    created_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP, server_default=text("CURRENT_TIMESTAMP")
    )

    customer: Mapped["Customer"] = relationship(
        back_populates="complaints"
    )


# =========================
# Support Tickets
# =========================

class SupportTicket(Base):
    __tablename__ = "support_tickets"

    ticket_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.customer_id"), nullable=False
    )
    issue_type: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[TicketStatus | None] = mapped_column(
        Enum(
            TicketStatus,
            name="ticket_status",
            values_callable=lambda enum: [item.value for item in enum]
        ),
        server_default=text("'open'")
    )
    created_at: Mapped[datetime | None] = mapped_column(
        TIMESTAMP, server_default=text("CURRENT_TIMESTAMP")
    )

    customer: Mapped["Customer"] = relationship(
        back_populates="support_tickets"
    )


# =========================
# Network Outages
# =========================

class NetworkOutage(Base):
    __tablename__ = "network_outages"

    outage_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    area_name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[OutageStatus | None] = mapped_column(
        Enum(
            OutageStatus,
            name="outage_status",
            values_callable=lambda enum: [item.value for item in enum]
        ),
        server_default=text("'active'")
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime)


# =========================
# Knowledge Base
# =========================

class KnowledgeBase(Base):
    __tablename__ = "knowledge_base"

    knowledge_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    category: Mapped[str | None] = mapped_column(String(100))
    question: Mapped[str | None] = mapped_column(Text)
    answer: Mapped[str | None] = mapped_column(Text)
    language: Mapped[str | None] = mapped_column(
        String(10), server_default=text("'ar'")
    )
    is_active: Mapped[bool | None] = mapped_column(
        Boolean, server_default=text("1")
    )


# =========================
# Agent Interactions
# =========================

class AgentInteraction(Base):
    __tablename__ = "agent_interactions"

    interaction_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    customer_id: Mapped[int | None] = mapped_column(
        ForeignKey("customers.customer_id")
    )
    user_message: Mapped[str | None] = mapped_column(Text)
    agent_response: Mapped[str | None] = mapped_column(Text)
    interaction_date: Mapped[datetime | None] = mapped_column(
        TIMESTAMP, server_default=text("CURRENT_TIMESTAMP")
    )

    customer: Mapped["Customer | None"] = relationship(
        back_populates="interactions"
    )
