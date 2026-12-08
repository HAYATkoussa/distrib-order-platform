import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, Column, Integer, String, CheckConstraint
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.exc import OperationalError

# Configure logging for simulated notifications
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("stocks-service")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://stocks:stocks@db-stocks:5432/stocks"
)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ---------------- Database Model ----------------
class StockItem(Base):
    __tablename__ = "stocks"

    product_id = Column(Integer, primary_key=True, index=True)
    product_name = Column(String, nullable=True)
    quantity = Column(Integer, nullable=False, default=0)

    # Database-level protection against negative stock
    __table_args__ = (
        CheckConstraint("quantity >= 0", name="check_stock_non_negative"),
    )


# ---------------- Pydantic Schemas ----------------
class StockOperation(BaseModel):
    quantity: int = Field(..., gt=0, description="Quantity must be greater than 0")
    order_id: int


class StockUpdate(BaseModel):
    quantity: int = Field(..., ge=0, description="New stock quantity")
    product_name: str | None = None


# ---------------- Startup & Initial Seed Data ----------------
def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Seed initial products matching the Catalogue if empty
        if db.query(StockItem).count() == 0:
            initial_stocks = [
                StockItem(product_id=1, product_name="Clavier", quantity=10),
                StockItem(product_id=2, product_name="Souris", quantity=5),
                StockItem(product_id=3, product_name="Écran", quantity=0),
                StockItem(product_id=4, product_name="Casque", quantity=20),
            ]
            db.add_all(initial_stocks)
            db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_db()
    except Exception as e:
        logger.error(f"Database init warning: {e}")
    yield


app = FastAPI(title="Service Stocks & Notifications", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    except OperationalError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database unavailable")
    finally:
        db.close()


# ---------------- Endpoints ----------------
@app.get("/health")
def health_check():
    return {"status": "ok", "service": "stocks-notifications"}


@app.get("/stocks")
def get_all_stocks(db: Session = Depends(get_db)):
    try:
        items = db.query(StockItem).all()
        return {item.product_id: item.quantity for item in items}
    except OperationalError:
        raise HTTPException(status_code=503, detail="Database unavailable")


@app.get("/stocks/{product_id}")
def get_stock(product_id: int, db: Session = Depends(get_db)):
    try:
        item = db.query(StockItem).filter(StockItem.product_id == product_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Produit inconnu")
        return {
            "product_id": item.product_id,
            "product_name": item.product_name,
            "quantity": item.quantity,
        }
    except OperationalError:
        raise HTTPException(status_code=503, detail="Database unavailable")


@app.put("/stocks/{product_id}")
@app.patch("/stocks/{product_id}")
def update_stock(product_id: int, update: StockUpdate, db: Session = Depends(get_db)):
    """Create or set a product's stock row to an exact quantity."""
    try:
        item = db.query(StockItem).filter(StockItem.product_id == product_id).with_for_update().first()
        if item:
            item.quantity = update.quantity
            if update.product_name is not None:
                item.product_name = update.product_name
        else:
            item = StockItem(product_id=product_id, product_name=update.product_name, quantity=update.quantity)
            db.add(item)
        db.commit()
        db.refresh(item)
        return {"product_id": item.product_id, "product_name": item.product_name, "quantity": item.quantity}
    except OperationalError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database unavailable")


@app.post("/stocks/{product_id}/reserve")
def reserve_stock(product_id: int, op: StockOperation, db: Session = Depends(get_db)):
    try:
        # Lock the row during transaction so two orders cannot overbook stock
        item = (
            db.query(StockItem)
            .filter(StockItem.product_id == product_id)
            .with_for_update()
            .first()
        )
        if not item:
            raise HTTPException(status_code=404, detail="Produit inconnu")

        if item.quantity < op.quantity:
            return JSONResponse(
                status_code=409,
                content={"detail": "Stock insuffisant"}
            )

        item.quantity -= op.quantity
        db.commit()
        db.refresh(item)

        # Simulated Notification
        logger.info(
            f"[NOTIFICATION] Order #{op.order_id}: Reserved {op.quantity} unit(s) "
            f"of product {product_id}. Remaining stock: {item.quantity}"
        )

        return {"product_id": product_id, "remaining": item.quantity}

    except OperationalError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database unavailable")


@app.post("/stocks/{product_id}/release")
def release_stock(product_id: int, op: StockOperation, db: Session = Depends(get_db)):
    try:
        item = (
            db.query(StockItem)
            .filter(StockItem.product_id == product_id)
            .with_for_update()
            .first()
        )
        if not item:
            raise HTTPException(status_code=404, detail="Produit inconnu")

        item.quantity += op.quantity
        db.commit()
        db.refresh(item)

        logger.info(
            f"[NOTIFICATION] Order #{op.order_id} cancelled: Released {op.quantity} unit(s) "
            f"of product {product_id}. Remaining stock: {item.quantity}"
        )

        return {"product_id": product_id, "remaining": item.quantity}

    except OperationalError:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database unavailable")
