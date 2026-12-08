import os
from collections.abc import Generator
from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional

import httpx
import psycopg
from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row
from pydantic import BaseModel, Field

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://payments:payments@localhost:5437/payments",
)
COMMANDES_SERVICE_URL = os.getenv("COMMANDES_SERVICE_URL", "http://service-commandes:8002").rstrip("/")
COMMANDES_TIMEOUT = 2.0

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'EUR',
    method VARCHAR(20) NOT NULL CHECK (method IN ('CARD', 'CASH', 'TRANSFER')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
"""

PaymentMethod = Literal["CARD", "CASH", "TRANSFER"]
PaymentStatus = Literal["PENDING", "PAID", "FAILED", "REFUNDED"]


class PaymentCreate(BaseModel):
    order_id: int = Field(..., gt=0)
    amount: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    currency: str = Field(default="EUR", min_length=3, max_length=3, pattern="^[A-Z]{3}$")
    method: PaymentMethod
    status: PaymentStatus = "PENDING"


class PaymentUpdate(BaseModel):
    amount: Optional[Decimal] = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3, pattern="^[A-Z]{3}$")
    method: Optional[PaymentMethod] = None
    status: Optional[PaymentStatus] = None


class PaymentResponse(BaseModel):
    id: int
    order_id: int
    amount: float
    currency: str
    method: PaymentMethod
    status: PaymentStatus
    created_at: datetime


app = FastAPI(title="Service Paiements", description="Gestion des paiements des commandes", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def initialize_database() -> None:
    with psycopg.connect(DATABASE_URL, connect_timeout=3) as conn:
        conn.execute(CREATE_TABLE_SQL)
        conn.commit()


def get_db() -> Generator[psycopg.Connection, None, None]:
    try:
        conn = psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=2)
    except Exception as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, f"Base de paiements indisponible : {exc}")
    try:
        conn.execute(CREATE_TABLE_SQL)
        conn.commit()
        yield conn
    finally:
        conn.close()


def serialize_payment(row: dict) -> dict:
    return {
        "id": row["id"],
        "order_id": row["order_id"],
        "amount": float(row["amount"]),
        "currency": row["currency"],
        "method": row["method"],
        "status": row["status"],
        "created_at": row["created_at"],
    }


def get_order(order_id: int) -> dict:
    try:
        response = httpx.get(f"{COMMANDES_SERVICE_URL}/orders/{order_id}", timeout=COMMANDES_TIMEOUT)
    except httpx.HTTPError:
        raise HTTPException(503, "Service Commandes indisponible pour vérifier la commande")
    if response.status_code == 404:
        raise HTTPException(404, f"Commande {order_id} introuvable")
    if response.status_code >= 500:
        raise HTTPException(503, "Service Commandes indisponible")
    if response.status_code != 200:
        raise HTTPException(502, f"Réponse inattendue de Commandes ({response.status_code})")
    return response.json()


def notify_order_payment(order_id: int, payment_status: str) -> None:
    """Best-effort notification: payment persistence never depends on Commandes availability."""
    try:
        httpx.patch(
            f"{COMMANDES_SERVICE_URL}/orders/{order_id}/payment",
            json={"payment_status": payment_status},
            timeout=COMMANDES_TIMEOUT,
        )
    except httpx.HTTPError:
        pass


@app.get("/health")
def health(db: psycopg.Connection = Depends(get_db)):
    db.execute("SELECT 1;")
    return {"status": "ok", "service": "payments", "database": "up"}


@app.post("/payments", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
def create_payment(payload: PaymentCreate, db: psycopg.Connection = Depends(get_db)):
    get_order(payload.order_id)
    row = db.execute(
        "INSERT INTO payments (order_id, amount, currency, method, status) "
        "VALUES (%s, %s, %s, %s, %s) RETURNING *;",
        (payload.order_id, payload.amount, payload.currency, payload.method, payload.status),
    ).fetchone()
    db.commit()
    if payload.status == "PAID":
        notify_order_payment(payload.order_id, payload.status)
    return serialize_payment(row)


@app.get("/payments", response_model=list[PaymentResponse])
def list_payments(
    order_id: Optional[int] = Query(default=None, gt=0),
    status_filter: Optional[PaymentStatus] = Query(default=None, alias="status"),
    db: psycopg.Connection = Depends(get_db),
):
    rows = db.execute(
        "SELECT * FROM payments WHERE (%s::integer IS NULL OR order_id = %s) "
        "AND (%s::text IS NULL OR status = %s) ORDER BY id DESC;",
        (order_id, order_id, status_filter, status_filter),
    ).fetchall()
    return [serialize_payment(row) for row in rows]


@app.get("/payments/{payment_id}", response_model=PaymentResponse)
def get_payment(payment_id: int, db: psycopg.Connection = Depends(get_db)):
    row = db.execute("SELECT * FROM payments WHERE id = %s;", (payment_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Paiement introuvable")
    return serialize_payment(row)


@app.get("/payments/order/{order_id}", response_model=list[PaymentResponse])
def list_order_payments(order_id: int, db: psycopg.Connection = Depends(get_db)):
    rows = db.execute("SELECT * FROM payments WHERE order_id = %s ORDER BY id DESC;", (order_id,)).fetchall()
    if not rows:
        raise HTTPException(404, f"Aucun paiement pour la commande {order_id}")
    return [serialize_payment(row) for row in rows]


@app.put("/payments/{payment_id}", response_model=PaymentResponse)
@app.patch("/payments/{payment_id}", response_model=PaymentResponse)
def update_payment(payment_id: int, payload: PaymentUpdate, db: psycopg.Connection = Depends(get_db)):
    updates = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not updates:
        raise HTTPException(400, "Aucun champ à mettre à jour")
    row = db.execute("SELECT * FROM payments WHERE id = %s;", (payment_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Paiement introuvable")
    current_status = row["status"]
    assignments = ", ".join(f"{field} = %s" for field in updates)
    values = list(updates.values()) + [payment_id]
    updated = db.execute(
        f"UPDATE payments SET {assignments} WHERE id = %s RETURNING *;",
        values,
    ).fetchone()
    db.commit()
    if updated["status"] == "PAID" and current_status != "PAID":
        notify_order_payment(updated["order_id"], "PAID")
    return serialize_payment(updated)


@app.delete("/payments/{payment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_payment(payment_id: int, db: psycopg.Connection = Depends(get_db)):
    deleted = db.execute("DELETE FROM payments WHERE id = %s RETURNING id;", (payment_id,)).fetchone()
    if not deleted:
        raise HTTPException(404, "Paiement introuvable")
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
